import { NextResponse } from 'next/server';
import { ReferenceError, MAX_FILE_BYTES, extractReferenceText } from './extract';
import type { RevisionFile } from './store';
export function referenceFailure(error:unknown){
 if(error instanceof ReferenceError)return NextResponse.json({code:error.status,message:error.message},{status:error.status});
 if(error && typeof error==='object' && 'code' in error && ['P2002','P2034'].includes(String(error.code)))return NextResponse.json({code:409,message:'资料刚刚发生更新，请刷新后重试'},{status:409});
 return NextResponse.json({code:500,message:'资料追踪操作失败，请稍后重试'},{status:500});
}
export async function referenceForm(request:Request){
 const size=Number(request.headers.get('content-length')??0);
 if(size>MAX_FILE_BYTES+65536)throw new ReferenceError('文件不能超过 8 MB',413);
 // Cap the actual body as well; content-length is untrusted or may be absent.
 const reader=request.body?.getReader();if(!reader)throw new ReferenceError('缺少文件内容');
 const chunks:Uint8Array[]=[];let length=0;
 while(true){const{done,value}=await reader.read();if(done)break;length+=value.length;if(length>MAX_FILE_BYTES+65536){await reader.cancel();throw new ReferenceError('文件不能超过 8 MB',413);}chunks.push(value);}
 try{return await new Response(Buffer.concat(chunks),{headers:{'Content-Type':request.headers.get('content-type')??''}}).formData();}
 catch{throw new ReferenceError('无法读取上传内容');}
}
export async function uploadedRevision(form:FormData):Promise<RevisionFile>{
 const file=form.get('file');if(!(file instanceof File)||!file.size)throw new ReferenceError('请选择资料文件');
 if(file.size>MAX_FILE_BYTES)throw new ReferenceError('文件不能超过 8 MB',413);
 const extracted=extractReferenceText(file.name,Buffer.from(await file.arrayBuffer()));
 return {...extracted,label:String(form.get('label')??'').slice(0,120),fileName:file.name};
}
