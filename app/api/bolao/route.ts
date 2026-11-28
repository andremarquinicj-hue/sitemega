import {NextRequest,NextResponse} from 'next/server';
import {z} from 'zod';
import {db,readDb} from '@/lib/db';
import {comparePoolStrategies} from '@/lib/mega-pool';

export const runtime='nodejs';
export const maxDuration=60;
export const dynamic='force-dynamic';

const input=z.object({
  participants:z.number().int().min(1).max(50),
  contribution:z.number().finite().min(6).max(5000),
  format:z.enum(['simple6','official7']),
  seed:z.number().int().optional()
}).strict();

export async function POST(request:NextRequest){
  let content:unknown;
  try{content=await request.json();}catch{return NextResponse.json({error:'Formato JSON inválido.'},{status:400});}
  const parsed=input.safeParse(content);
  if(!parsed.success)return NextResponse.json({error:'Parâmetros inválidos.',details:parsed.error.flatten()},{status:400});
  try{
    // O backtest histórico é apenas observacional: portfolios NÃO são ajustados
    // após observar seus resultados. Nunca classificar como previsão validada.
    let draws:Awaited<ReturnType<typeof readDb>>=[];
    let historyError:string|null=null;
    if(db()){
      try{draws=await readDb('megasena',500);}
      catch(err){historyError=err instanceof Error?err.message:'Histórico indisponível';}
    }else historyError='PostgreSQL não configurado; sem comparação histórica.';
    const seed=parsed.data.seed??(Math.floor(Math.random()*0x7fffffff)^Date.now());
    const result=comparePoolStrategies(parsed.data.participants,parsed.data.contribution,parsed.data.format,
      seed,draws);
    return NextResponse.json({...result,seed,historyStatus:historyError??'Histórico armazenado no PostgreSQL',
      dateInfo:{contest:3100,drawDate:'2027-01-01',bettingDeadline:'2026-12-31T22:00:00-03:00',
        source:'https://caixanoticias.caixa.gov.br/Paginas/Not%C3%ADcias/2026/11-NOVEMBRO/Premio-da-Mega-da-Virada-2026-deve-ultrapassar-R-1-bilhao.aspx'}},
      {headers:{'Cache-Control':'no-store'}});
  }catch(e){return NextResponse.json({error:e instanceof Error?e.message:'Falha ao analisar bolão.'},{status:422});}
}
