export interface IDropdownElement {
    value: string;
    displayValue: string;
    data?: unknown;
    disabled?: boolean;
}

export function mapFromElement<T>(type: new (...args: unknown[]) => T, element: IDropdownElement): T {
    return element === null ? null : new type(element);
}
