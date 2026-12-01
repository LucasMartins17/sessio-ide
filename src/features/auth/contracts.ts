export type AccountUser = { id: string; name: string; avatar: string | null };

export type AccountStatus = {
  state: 'guest' | 'signed-in' | 'unavailable';
  remote: 'disabled' | 'ready' | 'denied' | 'unavailable';
  user?: AccountUser;
  remaining?: number;
};

export const accountChannel = 'sessio-account';
