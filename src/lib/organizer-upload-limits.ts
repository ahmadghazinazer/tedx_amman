// Shared by the form, registration handler and Cloudflare request adapter.
export const ORGANIZER_CV_MAX_MB = 10;
export const ORGANIZER_DOCUMENT_MAX_MB = 2;
export const ORGANIZER_TOTAL_MAX_MB = ORGANIZER_CV_MAX_MB + 3 * ORGANIZER_DOCUMENT_MAX_MB;
export const ORGANIZER_CV_MAX_BYTES = ORGANIZER_CV_MAX_MB * 1024 * 1024;
export const ORGANIZER_DOCUMENT_MAX_BYTES = ORGANIZER_DOCUMENT_MAX_MB * 1024 * 1024;
export const ORGANIZER_TOTAL_MAX_BYTES = ORGANIZER_TOTAL_MAX_MB * 1024 * 1024;
// JSON carries four base64 uploads plus bounded registration fields and filenames.
export const ORGANIZER_REQUEST_MAX_BYTES = 4 * Math.ceil(ORGANIZER_TOTAL_MAX_BYTES / 3) + 64 * 1024;
