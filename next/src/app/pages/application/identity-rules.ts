export type Dob = { day: string; month: string; year: string };

const dobMessages = {
    nan: 'Invalid date: Not a number',
    dead: 'The undead are not welcome here',
    born: 'Surely a time traveller has better things to do?',
    day: 'Invalid date: Day should be between 1 and 31',
    month: 'Invalid date: Month should be between 1 and 12',
    monthday: "Invalid date: There aren't that many days in that month",
    febhigh: "Invalid date: February doesn't have that many days",
    leap: "Invalid date: February only has a 29th day if it's a leap year"
};

export function dobError({ day: dayText, month: monthText, year: yearText }: Dob, now = new Date()): string {
    if (!dayText || !monthText || !yearText) return '';
    const day = parseInt(dayText, 10);
    const month = parseInt(monthText, 10);
    const year = parseInt(yearText, 10);
    if (Number.isNaN(day) || Number.isNaN(month) || Number.isNaN(year) || Number.isNaN(new Date(`${month}/${day}/${year}`).getTime())) return dobMessages.nan;
    if (day < 1 || day > 31) return dobMessages.day;
    if (month < 1 || month > 12) return dobMessages.month;
    if (year < 1900) return dobMessages.dead;
    if (year > now.getFullYear()) return dobMessages.born;
    if ([4, 6, 9, 11].includes(month) && day === 31) return dobMessages.monthday;
    if (month === 2) {
        const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
        if (day > 29) return dobMessages.febhigh;
        if (day === 29 && !leap) return dobMessages.leap;
    }
    if (new Date(year, month - 1, day) > new Date(now.getFullYear(), now.getMonth(), now.getDate())) return dobMessages.born;
    return '';
}

export function clampDob(value: string, min: number, max: number): string {
    const digits = value.replace(/\D/g, '');
    const number = parseInt(digits, 10);
    if (Number.isNaN(number)) return digits;
    if (number < min) return String(min);
    if (number > max) return String(max);
    return digits;
}

const emailPattern = /^(?=.{1,254}$)(?=.{1,64}@)[a-zA-Z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[a-zA-Z0-9!#$%&'*+/=?^_`{|}~-]+)*@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/;

export function emailError(email: string, taken: boolean): string {
    if (!email) return 'Email is required';
    if (!emailPattern.test(email)) return 'Enter a valid email';
    return taken ? 'That email has already been taken' : '';
}

export function passwordError(password: string): string {
    if (!password) return 'Password is required';
    return password.length < 12 ? 'Password must be 12 characters or more' : '';
}

const characterBlock = /[`±~!@#$%^&*§¡€¢¶•ªº«()_+={}|[\]\\:;"<>?,./]/g;

export function nameOnly(value: string): string {
    return value.replace(characterBlock, '');
}

const titleCase = (value: string) => value.trim().toLowerCase().replace(/(^|[\s-])\S/g, match => match.toUpperCase());
const nameCase = (value: string) => titleCase(value).replace(/\b(Mc|Mac|O')(\w)/g, (_, prefix: string, letter: string) => `${prefix}${letter.toUpperCase()}`);

export function displayName(first: string, last: string): string {
    const firstName = titleCase(first);
    return `Cdt.${nameCase(last)}.${firstName ? firstName[0] : '?'}`;
}

export type Country = { value: string; code: string; name: string };

export function orderCountries(countries: Country[], ordered: string[]): Country[] {
    const list = [...countries];
    ordered.forEach((value, index) => {
        const at = list.findIndex(country => country.value === value);
        if (at !== -1) list.splice(index, 0, list.splice(at, 1)[0]);
    });
    return list;
}
