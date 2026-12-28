export type PhotoKind = 'photo' | 'story';

export interface PhotoView {
  readonly id: string;
  readonly width: number;
  readonly height: number;
}

/** Photos shared together, or one story */
export interface PhotoPost {
  readonly id: string;
  readonly caption: string;
  /** ISO date */
  readonly date: string;
  readonly photos: readonly PhotoView[];
}

export const MAX_PHOTOS = 10;
export const MAX_CAPTION_LENGTH = 2000;
/** Bytes of both sizes of one picture; the server accepts requests up to 4.5 MB */
export const MAX_UPLOAD = 4_200_000;

/** Up to 2560 pixels, for looking closely */
export const photoUrl = (id: string) => `/arkadas/foto/${id}`;
/** Up to 1280 pixels, for lists */
export const mediumPhotoUrl = (id: string) => `/arkadas/foto/${id}?boy=orta`;
