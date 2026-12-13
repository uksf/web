import { type ReactNode } from 'react';

export function Button({ children, quiet = false }: { children: ReactNode; quiet?: boolean }) {
    return <span className={quiet ? 'btn q sm' : 'btn'}>{children}</span>;
}
