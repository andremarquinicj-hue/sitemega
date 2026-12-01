import {NextRequest,NextResponse} from 'next/server';
import {getResults} from '@/lib/data';
import {isLottery} from '@/lib/rules';
import {drawWindow} from '@/lib/draw-window';
export const runtime='nodejs'; export const maxDuration=60;
export async function GET(request:NextRequest){
  const game=request.nextUrl.searchParams.get('lottery')||'megasena', raw=Number(request.nextUrl.searchParams.get('limit')||60);
  if(!isLottery(game)||!Number.isInteger(raw)||raw<1||raw>500)return NextResponse.json({error:'Parâmetros inválidos'},{status:400});
  try{
    const result=await getResults(game,raw);
    // Na janela pós-sorteio a CDN guarda a resposta só por 20 s; fora dela, 5 min.
    const awaiting=drawWindow(result.draws[0]).awaiting;
    return NextResponse.json({...result,window:drawWindow(result.draws[0])},{headers:{'Cache-Control':awaiting?'public, s-maxage=20, stale-while-revalidate=20':'public, s-maxage=300, stale-while-revalidate=600'}});
  }
  catch(error){return NextResponse.json({error:error instanceof Error?error.message:'Falha de consulta'},{status:502});}
}
