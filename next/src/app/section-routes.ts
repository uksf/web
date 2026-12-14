import type { ComponentType } from 'react';

export type SectionRoutes = [path: string, page: ComponentType][];

const modules = import.meta.glob<{ routes: SectionRoutes }>('./pages/*/routes.tsx', { eager: true });

export const sectionRoutes: SectionRoutes = Object.values(modules).flatMap(module => module.routes);
