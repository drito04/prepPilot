import { InterviewMedia } from '../src/interviews/media.js';
const media = new InterviewMedia();
media.configured();
await media.rooms.listRooms();
console.log('PASS: configured LiveKit service accepts authenticated requests');
