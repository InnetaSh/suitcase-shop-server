export interface CreateReviewDTO {
  suitcaseId: string;
  rating: number;
  comment: string;
  pros?: string;
  cons?: string;
}

export interface CreateReplyDTO {
  comment: string;
}

export interface UpdateReviewDTO {
  rating?: number;
  comment?: string;
  pros?: string;
  cons?: string;
}
