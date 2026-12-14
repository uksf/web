export type DialogTone = 'gold' | 'red' | 'amber';
export type DialogButton = { tone: 's' | 'p' | 'r'; label: string };
export type DialogItem = { tone: DialogTone; icon: string; heading: string; body?: string; pre?: string; buttons: DialogButton[]; source: string };
export type DialogSection = { name: string; dialogs?: DialogItem[]; notes?: string[] };
export type DialogCatalog = { title: string; qlead: string; sections: DialogSection[] };
