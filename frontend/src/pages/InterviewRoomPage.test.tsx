import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { InterviewRoomPage } from './InterviewRoomPage';
import { interviews, type InterviewSession } from '../api/interviews';

const mocks=vi.hoisted(()=>({user:{id:'host',role:'INTERVIEWER'},state:{} as InterviewSession}));
vi.mock('../auth/useAuth',()=>({useAuth:()=>({user:mocks.user})}));
vi.mock('../api/client',()=>({getAuthToken:async()=> 'test'}));
vi.mock('../api/interviews',()=>({interviews:{get:vi.fn(),command:vi.fn(),run:vi.fn(),media:vi.fn(),proctorEvent:vi.fn()}}));
vi.mock('y-monaco',()=>({MonacoBinding:vi.fn()}));
vi.mock('@livekit/components-react',async()=>{
  const React=await import('react');
  const layout=React.createContext(false);
  return {
    LiveKitRoom:({children}:{children:ReactNode})=>children,
    LayoutContextProvider:({children}:{children:ReactNode})=>React.createElement(layout.Provider,{value:true},children),
    GridLayout:({children}:{children:ReactNode})=>{
      if(!React.useContext(layout))throw new Error('GridLayout requires LayoutContextProvider');
      return React.createElement('div',null,children);
    },
    ParticipantTile:()=>null,RoomAudioRenderer:()=>null,ControlBar:()=>null,
    useTracks:()=>[],useConnectionState:()=> 'connected',
  };
});
vi.mock('../components/SolutionEditor',()=>({SolutionEditor:({code,disabled,onChange}:{code:string;disabled:boolean;onChange:(v:string)=>void})=><textarea aria-label="Collaborative code" value={code} readOnly={disabled} onChange={e=>onChange(e.target.value)}/>}));
vi.mock('socket.io-client',()=>({io:()=>{
  const handlers=new Map<string,()=>void>();
  const client={connected:true,on:(name:string,fn:()=>void)=>{handlers.set(name,fn);},connect:()=>{handlers.get('connect')?.();},disconnect:vi.fn(),removeAllListeners:vi.fn(),timeout:()=>client,
    emit:(_event:string,_payload:unknown,cb:(error:null,result:unknown)=>void)=>cb(null,{ok:true,data:mocks.state})};
  return client;
}}));
function open(){return render(<MemoryRouter initialEntries={['/interviews/room']}><Routes><Route path="/interviews/:id" element={<InterviewRoomPage/>}/></Routes></MemoryRouter>);}
beforeEach(()=>{
  vi.clearAllMocks();mocks.user={id:'host',role:'INTERVIEWER'};
  mocks.state={id:'room',title:'Technical round',kind:'INTERVIEW',status:'LIVE',capacity:2,durationSeconds:1800,scheduledAt:new Date().toISOString(),endsAt:new Date(Date.now()+1800000).toISOString(),serverTime:new Date().toISOString(),codingEnabled:true,language:'PYTHON',document:null,execution:null,recordingStatus:'STOPPED',invitations:[],questions:[],proctorEvents:[],proctorWarnings:[],chat:[],participants:[{userId:'host',name:'Host',role:'MODERATOR',status:'ADMITTED',canEdit:true,canPublish:true,recordingConsent:false}]};
  vi.mocked(interviews.get).mockImplementation(async()=>mocks.state);
  vi.mocked(interviews.command).mockResolvedValue(undefined);
  vi.mocked(interviews.run).mockResolvedValue(undefined);
  vi.mocked(interviews.media).mockResolvedValue({token:'test',url:'wss://example.invalid'});
});
describe('interview workspace',()=>{
  it('mounts the media grid inside its required layout provider',async()=>{
    open();
    fireEvent.click(await screen.findByRole('button',{name:'Join voice & video'}));
    expect(await screen.findByText('Media: connected')).toBeInTheDocument();
  });
  it('shows coding, questions, chat and participants in the standalone workspace',async()=>{
    open();expect(await screen.findByText('Shared coding workspace')).toBeInTheDocument();
    expect(screen.getByRole('textbox',{name:'Collaborative code'})).not.toHaveAttribute('readonly');
    expect(screen.getByRole('heading',{name:'Session chat'})).toBeInTheDocument();
    expect(screen.getByRole('heading',{name:/Participants/})).toBeInTheDocument();
  });
  it('allows admitted candidates to chat while keeping language and revoked editing locked',async()=>{
    mocks.user={id:'host',role:'STUDENT'};mocks.state.participants[0].role='PARTICIPANT';mocks.state.participants[0].canEdit=false;
    Object.defineProperty(HTMLElement.prototype,'requestFullscreen',{configurable:true,value:vi.fn().mockResolvedValue(undefined)});
    open();const fullscreenRoot=screen.getByRole('main');fireEvent.click(screen.getByText('Enter full screen and continue'));
    expect(await screen.findByRole('textbox',{name:'Chat message'})).toBeEnabled();
    expect(screen.getByRole('textbox',{name:'Collaborative code'})).toHaveAttribute('readonly');
    expect(screen.getByLabelText('Shared language')).toBeDisabled();
    expect(screen.getByRole('button',{name:'Run code'})).toBeDisabled();
    expect(screen.getByRole('main')).toBe(fullscreenRoot);
  });
  it('keeps waiting candidates outside coding and chat',async()=>{
    mocks.state.participants[0].status='WAITING';mocks.state.participants[0].role='PARTICIPANT';
    open();expect(await screen.findByText('You’re in the waiting room')).toBeInTheDocument();
    expect(screen.queryByLabelText('Collaborative code')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Chat message')).not.toBeInTheDocument();
  });
  it('disables execution and chat after the server deadline',async()=>{
    mocks.state.endsAt=new Date(Date.now()-10000).toISOString();open();
    expect(await screen.findByRole('button',{name:'Run code'})).toBeDisabled();
    expect(screen.getByLabelText('Chat message')).toBeDisabled();
  });
  it('prevents overlapping execution and shares stdout and compiler diagnostics',async()=>{
    let finish!:()=>void;vi.mocked(interviews.run).mockImplementation(()=>new Promise(resolve=>{finish=()=>resolve(undefined);}));
    open();const run=await screen.findByRole('button',{name:'Run code'});fireEvent.click(run);fireEvent.click(run);
    await waitFor(()=>expect(interviews.run).toHaveBeenCalledTimes(1));
    mocks.state.execution={stdout:'5\n',stderr:'compiler diagnostic',code:1,status:'COMPILE_ERROR',runtimeMs:null,language:'JAVA',sourceCode:'broken',stdin:'',executedAt:new Date().toISOString()};finish();
    expect(await screen.findByLabelText('Shared execution output')).toHaveTextContent('5');
    expect(screen.getByLabelText('Shared execution errors')).toHaveTextContent('compiler diagnostic');
  });
});
