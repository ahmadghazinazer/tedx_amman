import{Buffer}from'node:buffer';
import{createHash}from'node:crypto';
import{AdminInputError,adminRecord,adminText}from'./admin-input';
import{CURATION_DOCUMENT_MAX_BYTES,CURATION_DOCUMENT_TYPES,CURATION_RESOURCE_CATEGORIES}from'../../src/utils/curation-dossier';
export function curationResourceLink(value:unknown){
 const url=adminText(value,'Resource link',1500,true);let parsed:URL;try{parsed=new URL(url);}catch{throw new AdminInputError('Use a complete HTTPS resource link.');}
 if(parsed.protocol!=='https:'||parsed.username||parsed.password||[...url].some(c=>c.charCodeAt(0)<=32||c.charCodeAt(0)===127))throw new AdminInputError('Use an HTTPS link without account credentials.');
 return parsed.href;
}
export function curationResourceDetails(value:unknown){
 const data=adminRecord(value);const category=adminText(data.category,'Category',20,true);
 if(!(CURATION_RESOURCE_CATEGORIES as readonly string[]).includes(category))throw new AdminInputError('Choose a resource category.');
 return{title:adminText(data.title,'Resource title',200,true),category,notes:adminText(data.notes,'Resource notes',4000)};
}
export function curationDocument(value:unknown){
 const data=adminRecord(value),details=curationResourceDetails(data);
 if(Object.keys(data).some(k=>!['title','category','notes','fileName','mimeType','base64'].includes(k)))throw new AdminInputError('Invalid upload field.');
 const mimeType=adminText(data.mimeType,'File type',100,true);
 if(!(CURATION_DOCUMENT_TYPES as readonly string[]).includes(mimeType))throw new AdminInputError('Upload a PDF, JPEG, PNG or WebP file, or add another document as a secure link.');
 const rawFileName=adminText(data.fileName,'File name',200,true).split('').map(c=>c.charCodeAt(0)<32||c.charCodeAt(0)===127||['/','\\'].includes(c)?'_':c).join('');
 let encoded=typeof data.base64==='string'?data.base64:'';
 if(encoded.startsWith('data:')){const prefix=`data:${mimeType};base64,`;if(!encoded.startsWith(prefix))throw new AdminInputError('The file type does not match its content.');encoded=encoded.slice(prefix.length);}
 if(!encoded||encoded.length>Math.ceil(CURATION_DOCUMENT_MAX_BYTES/3)*4||encoded.length%4!==0||!/^[A-Za-z0-9+/]+={0,2}$/.test(encoded))throw new AdminInputError('Use a valid file of at most 10 MB.');
 const bytes=Buffer.from(encoded,'base64');if(!bytes.length||bytes.length>CURATION_DOCUMENT_MAX_BYTES||bytes.toString('base64')!==encoded)throw new AdminInputError('Use a valid file of at most 10 MB.');
 const valid=mimeType==='application/pdf'?bytes.subarray(0,5).toString('ascii')==='%PDF-'&&bytes.subarray(-1024).includes(Buffer.from('%%EOF')):mimeType==='image/jpeg'?bytes[0]===255&&bytes[1]===216&&bytes[2]===255:mimeType==='image/png'?bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])):bytes.toString('ascii',0,4)==='RIFF'&&bytes.toString('ascii',8,12)==='WEBP';
 if(!valid)throw new AdminInputError('The file content does not match its type.');
 const extension=mimeType==='application/pdf'?'pdf':mimeType==='image/jpeg'?'jpg':mimeType==='image/png'?'png':'webp';
 const fileName=rawFileName.replace(/\.[^.]{1,10}$/,'').slice(0,190)+'.'+extension;
 return{...details,file_name:fileName,mime_type:mimeType,size_bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex'),extension,bytes};
}
