import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', title: 'Today | Dev Daily', loadComponent: () => import('./pages/today').then((m) => m.TodayPage) },
  { path: 'news', title: 'News | Dev Daily', loadComponent: () => import('./pages/news').then((m) => m.NewsPage) },
  { path: 'practice', title: 'Practice | Dev Daily', loadComponent: () => import('./pages/practice').then((m) => m.PracticePage) },
  { path: 'practice/:id', title: 'Task | Dev Daily', loadComponent: () => import('./pages/task').then((m) => m.TaskPage) },
  { path: 'saved', title: 'Saved | Dev Daily', loadComponent: () => import('./pages/saved').then((m) => m.SavedPage) },
  { path: 'settings', title: 'Settings | Dev Daily', loadComponent: () => import('./pages/settings').then((m) => m.SettingsPage) },
  { path: '**', redirectTo: '' },
];
