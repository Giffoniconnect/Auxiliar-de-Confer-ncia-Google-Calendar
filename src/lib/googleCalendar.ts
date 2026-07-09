/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { initializeApp } from 'firebase/app';
import { getAuth, signInWithPopup, GoogleAuthProvider, onAuthStateChanged, User, signOut } from 'firebase/auth';
import { CalendarEvent } from '../types';
import firebaseConfig from '../../firebase-applet-config.json';

// Initialize Firebase
const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);

const provider = new GoogleAuthProvider();
// Add required Google Calendar scopes
provider.addScope('https://www.googleapis.com/auth/calendar.events');
provider.addScope('https://www.googleapis.com/auth/calendar.readonly');
// Force Google to show the consent screen so users must authorize Calendar scopes
provider.setCustomParameters({
  prompt: 'consent'
});

let isSigningIn = false;
let cachedAccessToken: string | null = null;

// Initialize auth state listener
export const initAuth = (
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: () => void
) => {
  return onAuthStateChanged(auth, async (user: User | null) => {
    if (user) {
      if (cachedAccessToken) {
        if (onAuthSuccess) onAuthSuccess(user, cachedAccessToken);
      } else {
        // Try to retrieve token or wait for manual sign in
        if (!isSigningIn) {
          if (onAuthFailure) onAuthFailure();
        }
      }
    } else {
      cachedAccessToken = null;
      if (onAuthFailure) onAuthFailure();
    }
  });
};

// Sign in with Google
export const googleSignIn = async (): Promise<{ user: User; accessToken: string } | null> => {
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Não foi possível obter o token de acesso do Google.');
    }
    cachedAccessToken = credential.accessToken;
    return { user: result.user, accessToken: cachedAccessToken };
  } catch (error: any) {
    console.error('Erro de login:', error);
    throw error;
  } finally {
    isSigningIn = false;
  }
};

// Sign out
export const logout = async () => {
  await signOut(auth);
  cachedAccessToken = null;
};

export const getAccessToken = (): string | null => {
  return cachedAccessToken;
};

export const setAccessToken = (token: string | null) => {
  cachedAccessToken = token;
};

// --- Google Calendar API Wrapper ---

const handleApiError = async (response: Response, prefix: string): Promise<Error> => {
  let errorMsg = '';
  try {
    const errorJson = await response.json();
    errorMsg = errorJson?.error?.message || JSON.stringify(errorJson);
  } catch (e) {
    try {
      errorMsg = await response.text();
    } catch (e2) {
      errorMsg = response.statusText || 'Erro desconhecido';
    }
  }
  return new Error(`${prefix} (Status ${response.status}): ${errorMsg}`);
};

// Fetch primary calendar events
export const fetchGoogleEvents = async (
  accessToken: string,
  timeMin?: string,
  timeMax?: string
): Promise<CalendarEvent[]> => {
  try {
    let url = 'https://www.googleapis.com/calendar/v3/calendars/primary/events?singleEvents=true&orderBy=startTime';
    if (timeMin) url += `&timeMin=${encodeURIComponent(timeMin)}`;
    if (timeMax) url += `&timeMax=${encodeURIComponent(timeMax)}`;

    const response = await fetch(url, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
    });

    if (!response.ok) {
      throw await handleApiError(response, 'Erro na API do Google Calendar');
    }

    const data = await response.json();
    const items = data.items || [];

    return items.map((item: any) => {
      const startDateTime = item.start?.dateTime || item.start?.date || '';
      const endDateTime = item.end?.dateTime || item.end?.date || '';
      const allDay = !!item.start?.date && !item.start?.dateTime;

      return {
        id: item.id,
        title: item.summary || 'Sem Título',
        description: item.description || '',
        start: startDateTime,
        end: endDateTime,
        allDay,
        location: item.location || '',
        synced: true,
        googleEventId: item.id,
      };
    });
  } catch (error) {
    console.error('Erro ao buscar eventos do Google Calendar:', error);
    throw error;
  }
};

// Create a new event on Google Calendar
export const createGoogleEvent = async (
  accessToken: string,
  event: Omit<CalendarEvent, 'id' | 'synced' | 'googleEventId'>
): Promise<CalendarEvent> => {
  try {
    const body: any = {
      summary: event.title,
      description: event.description || '',
      location: event.location || '',
    };

    if (event.allDay) {
      body.start = { date: event.start.split('T')[0] };
      body.end = { date: event.end.split('T')[0] };
    } else {
      body.start = { dateTime: event.start };
      body.end = { dateTime: event.end };
    }

    const response = await fetch('https://www.googleapis.com/calendar/v3/calendars/primary/events', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      throw await handleApiError(response, 'Erro ao criar evento');
    }

    const createdItem = await response.json();
    return {
      id: createdItem.id,
      title: createdItem.summary || 'Sem Título',
      description: createdItem.description || '',
      start: createdItem.start?.dateTime || createdItem.start?.date || event.start,
      end: createdItem.end?.dateTime || createdItem.end?.date || event.end,
      allDay: event.allDay,
      location: createdItem.location || '',
      synced: true,
      googleEventId: createdItem.id,
    };
  } catch (error) {
    console.error('Erro ao criar evento no Google Calendar:', error);
    throw error;
  }
};

// Update an event on Google Calendar
export const updateGoogleEvent = async (
  accessToken: string,
  googleEventId: string,
  event: Partial<CalendarEvent>
): Promise<boolean> => {
  try {
    const getRes = await fetch(`https://www.googleapis.com/calendar/v3/calendars/primary/events/${googleEventId}`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    if (!getRes.ok) {
      console.warn(`Evento ${googleEventId} não encontrado no Google. Pular atualização.`);
      return false;
    }

    const currentEvent = await getRes.json();

    const body: any = {
      ...currentEvent,
      summary: event.title !== undefined ? event.title : currentEvent.summary,
      description: event.description !== undefined ? event.description : currentEvent.description,
      location: event.location !== undefined ? event.location : currentEvent.location,
    };

    if (event.start && event.end) {
      if (event.allDay) {
        body.start = { date: event.start.split('T')[0] };
        body.end = { date: event.end.split('T')[0] };
      } else {
        body.start = { dateTime: event.start };
        body.end = { dateTime: event.end };
      }
    }

    const response = await fetch(`https://www.googleapis.com/calendar/v3/calendars/primary/events/${googleEventId}`, {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      throw await handleApiError(response, 'Erro ao atualizar evento');
    }

    return true;
  } catch (error) {
    console.error('Erro ao atualizar evento no Google Calendar:', error);
    throw error;
  }
};

// Delete an event on Google Calendar
export const deleteGoogleEvent = async (
  accessToken: string,
  googleEventId: string
): Promise<boolean> => {
  try {
    const response = await fetch(`https://www.googleapis.com/calendar/v3/calendars/primary/events/${googleEventId}`, {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });

    if (response.status === 404) {
      console.warn(`Evento ${googleEventId} já foi excluído do Google Calendar.`);
      return true;
    }

    if (!response.ok) {
      throw await handleApiError(response, 'Erro ao excluir evento');
    }

    return true;
  } catch (error) {
    console.error('Erro ao excluir evento no Google Calendar:', error);
    throw error;
  }
};
