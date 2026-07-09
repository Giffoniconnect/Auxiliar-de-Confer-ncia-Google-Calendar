/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface Task {
  id: string;
  title: string;
  description?: string;
  dueDate: string; // YYYY-MM-DD
  dueTime?: string; // HH:MM
  completed: boolean;
  category: 'work' | 'personal' | 'health' | 'learning' | 'other';
  reminderMinutesBefore?: number; // e.g., 0, 15, 30, 60, 1440
  reminderTriggered?: boolean;
  synced: boolean;
  isOfflineCreated?: boolean;
  googleEventId?: string;
}

export interface CalendarEvent {
  id: string;
  title: string;
  description?: string;
  start: string; // ISO string
  end: string;   // ISO string
  allDay: boolean;
  location?: string;
  synced: boolean;
  isOfflineCreated?: boolean;
  googleEventId?: string;
}

export interface SyncStats {
  lastSyncTime: string | null;
  pendingTasks: number;
  pendingEvents: number;
}
