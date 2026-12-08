import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
export async function POST(request: Request) {
 const db=await createClient(); const {data:{user}}=await db.auth.getUser();
 if(!user) return NextResponse.json({error:'Sign in required.'},{status:401});
 const body=await request.json().catch(()=>null); const action=body?.action;
 if(action==='start') {
  const ensembleId=String(body?.ensembleId??''); const activity=String(body?.activityName??'Practice');
  const {data:member}=await db.from('ensemble_members').select('id').eq('ensemble_id',ensembleId).eq('student_id',user.id).eq('status','active').maybeSingle();
  if(!member) return NextResponse.json({error:'You are not an active member of this ensemble.'},{status:403});
  const {data:existing}=await db.from('practice_sessions').select('id').eq('student_id',user.id).is('ended_at',null).maybeSingle();
  if(existing) return NextResponse.json({error:'You already have an active practice session.'},{status:409});
  const {data,error}=await db.from('practice_sessions').insert({student_id:user.id,ensemble_id:ensembleId,started_at:new Date().toISOString(),activity_name:activity.slice(0,100),source:'app'}).select('id,started_at,activity_name').single();
  if(error) return NextResponse.json({error:error.message},{status:400}); return NextResponse.json({session:data});
 }
 if(action==='stop') {
  const id=String(body?.sessionId??''); const {data:session}=await db.from('practice_sessions').select('id,started_at').eq('id',id).eq('student_id',user.id).is('ended_at',null).maybeSingle();
  if(!session) return NextResponse.json({error:'Active session not found.'},{status:404});
  const ended=new Date(); const seconds=Math.max(0,Math.min(86400,Math.floor((ended.getTime()-new Date(session.started_at).getTime())/1000)));
  const {error}=await db.from('practice_sessions').update({ended_at:ended.toISOString(),duration_seconds:seconds}).eq('id',id);
  if(error) return NextResponse.json({error:error.message},{status:400}); return NextResponse.json({durationSeconds:seconds});
 }
 return NextResponse.json({error:'Unknown action.'},{status:400});
}
