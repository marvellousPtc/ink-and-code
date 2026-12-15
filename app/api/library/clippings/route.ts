import { prisma } from '@/lib/prisma';
import { ApiError, requireAuth, success } from '@/lib/api-response';
import { parseDesk } from '@/lib/clippings';
import { saveClippings } from '@/lib/clipping-store';

export async function POST(request:Request){
 const {userId,error}=await requireAuth();
 if(error||!userId)return error??ApiError.unauthorized();
 if(Number(request.headers.get('content-length'))>600000)return ApiError.badRequest('摘录过长，请分批保存');
 const input=parseDesk(await request.json().catch(()=>null), true);
 if(!input)return ApiError.badRequest('摘录格式有误，请检查原文和笔记。');
 try{
   const result=await prisma.$transaction(tx=>saveClippings(tx,userId,input),{timeout:15000});
   return success(result);
 }catch{
   return ApiError.internal('暂时无法保存，请重试或先下载草稿。');
 }
}
