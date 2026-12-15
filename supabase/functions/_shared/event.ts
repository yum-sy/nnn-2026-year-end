import {closesAt} from '../../../shared/eventSchedule.ts'

const configured = Deno.env.get('NNN_EVENT_CLOSES_AT')
const deadline = configured ? Date.parse(configured) : closesAt
if (!Number.isFinite(deadline)) throw Error('Invalid event closing time')

export const remainingSeconds = () => Math.floor((deadline - Date.now()) / 1000)
export const eventClosed = () => Date.now() >= deadline
