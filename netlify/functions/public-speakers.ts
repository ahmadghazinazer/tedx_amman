import { handler as speakers } from './admin-speakers';
import { publicReadHandler } from '../shared/public-read-handler';

export const handler = publicReadHandler(speakers);
