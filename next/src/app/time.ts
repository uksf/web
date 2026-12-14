export function timeAgo(value: string | Date, now: Date = new Date()): string {
    const seconds = Math.round(Math.abs((now.getTime() - new Date(value).getTime()) / 1000));
    if (Number.isNaN(seconds)) return '';
    const minutes = Math.round(seconds / 60);
    const hours = Math.round(minutes / 60);
    const days = Math.round(hours / 24);
    if (seconds <= 45) return 'a few seconds ago';
    if (seconds <= 90) return 'a minute ago';
    if (minutes <= 45) return `${minutes} minutes ago`;
    if (minutes <= 90) return 'an hour ago';
    if (hours <= 22) return `${hours} hours ago`;
    if (hours <= 36) return 'a day ago';
    if (days <= 25) return `${days} days ago`;
    if (days <= 45) return 'a month ago';
    if (days <= 345) return `${Math.round(days / 30.416)} months ago`;
    if (days <= 545) return 'a year ago';
    return `${Math.round(days / 365)} years ago`;
}

export function zonedTime(time: Date, zone: string, short = false): string {
    return new Intl.DateTimeFormat('en-GB', {
        hour: '2-digit', minute: '2-digit', ...(short ? {} : { second: '2-digit' }), hourCycle: 'h23',
        ...(zone === 'Local' ? {} : { timeZone: zone })
    }).format(time);
}
