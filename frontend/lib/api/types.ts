export type TokenRequest = {
  room_name?: string;
  identity?: string;
  name?: string;
};

export type TokenResponse = {
  token: string;
  url: string;
  room_name: string;
  identity: string;
};
