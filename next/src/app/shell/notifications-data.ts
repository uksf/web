import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuthState } from '../../core/auth-context';
import { useCore } from '../core-context';
import { useHub } from '../hubs';
import { useApiQuery, useSetApiData } from '../query';

export interface AppNotification { id: string; icon: string; message: string; link?: string | null; read: boolean; timestamp: string }

export const notificationsPath = '/notifications';

export function addNotification(list: AppNotification[], notification: AppNotification): AppNotification[] {
    return [notification, ...list.filter(item => item.id !== notification.id)];
}

export function markRead(list: AppNotification[], ids: string[]): AppNotification[] {
    return list.map(item => ids.includes(item.id) ? { ...item, read: true } : item);
}

export function removeNotifications(list: AppNotification[], ids: string[]): AppNotification[] {
    return list.filter(item => !ids.includes(item.id));
}

export function useNotifications() {
    const { api, messages } = useCore();
    const { account } = useAuthState();
    const location = useLocation();
    const navigate = useNavigate();
    const query = useApiQuery<AppNotification[]>(account ? notificationsPath : null);
    const setData = useSetApiData();
    const [open, setOpen] = useState(false);
    const notifications = query.data ?? [];
    const unread = notifications.filter(item => !item.read);
    const unreadRef = useRef(unread);
    unreadRef.current = unread;
    const update = (change: (list: AppNotification[]) => AppNotification[]) => setData<AppNotification[]>(notificationsPath, current => change(current ?? []));

    useHub(account ? `notifications?userId=${encodeURIComponent(account.id)}` : null, {
        ReceiveNotification: notification => update(list => addNotification(list, notification as AppNotification)),
        ReceiveRead: ids => update(list => markRead(list, ids as string[])),
        ReceiveClear: ids => update(list => removeNotifications(list, ids as string[]))
    }, () => void query.refetch());

    const clear = (targets: AppNotification[], onFailed: () => void = () => undefined) => {
        if (!targets.length) return;
        const ids = targets.map(item => item.id);
        api.request('POST', '/notifications/clear', { notifications: targets }).then(() => update(list => removeNotifications(list, ids)), onFailed);
    };

    const dismiss = (targets: AppNotification[]) => clear(targets, () => messages.failed(targets.length === 1 ? 'The notification was not cleared' : 'The notifications were not cleared'));

    useEffect(() => { setOpen(false); }, [location.pathname, location.search]);

    useEffect(() => {
        const current = location.pathname + location.search;
        const matching = notifications.filter(item => item.link === current || item.link === location.pathname);
        if (matching.length) clear(matching);
    }, [location.pathname, location.search, query.data]);

    useEffect(() => {
        if (!open) return;
        const targets = unreadRef.current;
        if (!targets.length) return;
        const timer = setTimeout(() => {
            api.request('POST', '/notifications/read', { notifications: targets }).then(() => update(list => markRead(list, targets.map(item => item.id))), () => undefined);
        }, 2000);
        return () => clearTimeout(timer);
    }, [open]);

    const toggle = () => setOpen(value => !value);

    const openNotification = (notification: AppNotification) => {
        if (!notification.link) return;
        clear([notification]);
        setOpen(false);
        navigate(notification.link);
    };

    return { enabled: !!account, query, notifications, unread, open, setOpen, toggle, dismiss, openNotification };
}
