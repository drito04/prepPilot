import { useEffect, useState, type ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router';
import { readActiveInterview } from '../lib/interviewGuard';

export function InterviewRouteGuard({ children }: { children: ReactNode }) {
  const location = useLocation();
  const [,refresh]=useState(0);
  const active = readActiveInterview();
  // An expired identity must still be able to sign in again and recover the room.
  const blocked = active && location.pathname !== active.path && location.pathname !== '/login';
  useEffect(() => {
    if (blocked) window.dispatchEvent(new Event('preppilot:interview-navigation-attempt'));
  }, [blocked, location.pathname]);
  useEffect(()=>{
    const refreshMarker=()=>refresh(value=>value+1);
    window.addEventListener('preppilot:interview-unlocked',refreshMarker);
    window.addEventListener('storage',refreshMarker);
    return()=>{window.removeEventListener('preppilot:interview-unlocked',refreshMarker);window.removeEventListener('storage',refreshMarker);};
  },[]);
  return blocked ? <Navigate to={active.path} replace /> : children;
}
