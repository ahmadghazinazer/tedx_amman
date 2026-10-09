import {adminId,adminText,AdminInputError} from './admin-input';
import {TASK_CATEGORIES,TASK_STATES} from '../../src/utils/admin-operations';
export function operationsDate(value:unknown) {
  if(value == null || value==='')return null;
  if(typeof value!=='string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || Number(value.slice(0,4))<2000 || Number(value.slice(0,4))>2100 || (!Number.isFinite(new Date(value+'T12:00:00Z').getTime()) || new Date(value+'T12:00:00Z').toISOString().slice(0,10)!==value))throw new AdminInputError('Enter a valid date.');
  return value;
}
export function taskInput(body:Record<string,unknown>) {
  if(!TASK_CATEGORIES.includes(body.category as never) || !TASK_STATES.includes(body.status as never) || !['normal','high','critical'].includes(String(body.priority)))throw new AdminInputError('Invalid task category, status or priority.');
  if(!Number.isSafeInteger(body.version) || Number(body.version)<0)throw new AdminInputError('Invalid task version.');
  return {p_id:adminId(body.id),p_version:body.version,p_title:adminText(body.title,'Task title',160,true),p_description:adminText(body.description,'Task details',4000),p_category:body.category,p_status:body.status,p_priority:body.priority,p_owner:body.ownerId?adminId(body.ownerId):null,p_due:operationsDate(body.dueDate)};
}
