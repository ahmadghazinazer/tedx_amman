import { handler as team } from './admin-team';
import { publicReadHandler } from '../shared/public-read-handler';

export const handler = publicReadHandler(team);
