import { AccessToken, RoomServiceClient, EgressClient, EncodedFileOutput, S3Upload } from 'livekit-server-sdk';
import { ensure } from './policy.js';

export class InterviewMedia {
  constructor(env = process.env) {
    this.env = env;
    this.ready = Boolean(env.LIVEKIT_URL && env.LIVEKIT_API_KEY && env.LIVEKIT_API_SECRET);
    if (this.ready) ensure(/^wss:\/\/[a-z0-9-]+\.livekit\.cloud\/?$/i.test(env.LIVEKIT_URL),
      503, 'This deployment requires a LiveKit Cloud wss URL for token revocation');
    if (this.ready) {
      const url = env.LIVEKIT_INTERNAL_URL || env.LIVEKIT_URL.replace(/^ws/, 'http');
      this.rooms = new RoomServiceClient(url, env.LIVEKIT_API_KEY, env.LIVEKIT_API_SECRET);
      this.egress = new EgressClient(url, env.LIVEKIT_API_KEY, env.LIVEKIT_API_SECRET);
    }
  }
  configured() { ensure(this.ready, 503, 'Configure LiveKit before joining media'); }
  room(id) { return `interview-${id}`; }
  async token(s, p, name, exp) {
    this.configured();
    const ttl = Math.min(120, exp - Math.floor(Date.now()/1000), Math.floor((new Date(s.ends_at).getTime()-Date.now())/1000));
    ensure(ttl > 0, 401, 'Session expired');
    // Create before issuing tokens so Cloud can revoke identities that have not connected yet.
    await this.rooms.createRoom({name:this.room(s.id),emptyTimeout:300,departureTimeout:300,maxParticipants:s.capacity+1});
    const token = new AccessToken(this.env.LIVEKIT_API_KEY, this.env.LIVEKIT_API_SECRET,
      { identity: p.user_id, name, ttl });
    token.addGrant({ roomJoin: true, room: this.room(s.id), canPublish: p.can_publish,
      canSubscribe: true, canPublishData: false });
    return { token: await token.toJwt(), url: this.env.LIVEKIT_URL };
  }
  async remove(id, userId) {
    if (!this.ready) return;
    try { await this.rooms.removeParticipant(this.room(id), userId); }
    catch (e) { if (e.status !== 404 && e.code !== 'not_found') throw e; }
  }
  async permission(id, userId, canPublish) {
    if (!this.ready) return;
    try { await this.rooms.updateParticipant(this.room(id), userId, undefined,
      { canPublish, canSubscribe: true, canPublishData: false }); }
    catch (e) {
      if (e.status !== 404 && e.code !== 'not_found') throw e;
      await this.remove(id,userId);
    }
  }
  async close(id) {
    if (!this.ready) return;
    try { await this.rooms.deleteRoom(this.room(id)); }
    catch (e) { if (e.status !== 404 && e.code !== 'not_found') throw e; }
  }
  async participants(id) {
    try { return await this.rooms.listParticipants(this.room(id)); }
    catch(e) { if(e.status===404||e.code==='not_found') return [];throw e; }
  }
  async recordings(id) { return this.egress.listEgress({roomName:this.room(id)}); }
  async startRecording(id) {
    this.configured();
    const e = this.env;
    ensure(e.RECORDING_S3_BUCKET && e.RECORDING_S3_ACCESS_KEY && e.RECORDING_S3_SECRET,
      503, 'Recording storage is not configured');
    const output = new EncodedFileOutput({ filepath: `interviews/${id}/{time}.mp4`,
      output: { case: 's3', value: new S3Upload({ bucket: e.RECORDING_S3_BUCKET,
        region: e.RECORDING_S3_REGION || 'us-east-1', endpoint: e.RECORDING_S3_ENDPOINT || '',
        accessKey: e.RECORDING_S3_ACCESS_KEY, secret: e.RECORDING_S3_SECRET,
        forcePathStyle: Boolean(e.RECORDING_S3_ENDPOINT) }) } });
    const result = await this.egress.startRoomCompositeEgress(this.room(id), { file: output }, { layout: 'grid' });
    return result.egressId;
  }
  async stopRecording(id) {
    this.configured();
    const recordings=await this.egress.listEgress({egressId:id});
    const current=recordings.find(r=>r.egressId===id);
    // Ending/complete/failed/aborted egress is already no longer accepting new media.
    if(current && current.status>=2) return;
    await this.egress.stopEgress(id);
  }
}
