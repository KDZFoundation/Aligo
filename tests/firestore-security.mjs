import { initializeApp, deleteApp } from 'firebase/app';
import { getFirestore, connectFirestoreEmulator, doc, collection, getDocs, getDoc, setDoc, updateDoc, deleteDoc, writeBatch, runTransaction, serverTimestamp as time, deleteField, arrayUnion, setLogLevel } from 'firebase/firestore';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

setLogLevel('silent');
const projectId = 'demo-aligo-security';
const port = 8789;
const apps = [];
const {spawn} = await import('node:child_process');
const jar = process.env.FIRESTORE_JAR;
if (!jar) throw Error('Set FIRESTORE_JAR to the local emulator jar');
const emulator = spawn(process.env.JAVA_BIN || 'java',['-Duser.language=en','-Duser.country=US','-jar',jar,'--host','127.0.0.1','--port',String(port),'--project_id',projectId,'--rules','firestore.rules'],{windowsHide:true});
let logs = '';
const timeout = setTimeout(()=>{console.error(logs.slice(-1500));process.exit(1)},60000);
process.on('exit',()=>emulator.kill());
await new Promise((resolve,reject)=>{
  emulator.on('error',reject);
  emulator.on('exit',()=>reject(Error(logs.slice(-1000))));
  for (const stream of [emulator.stdout,emulator.stderr]) stream.on('data',chunk=>{
    logs=(logs+chunk).slice(-6000);
    if(logs.includes('Dev App Server is now running')) resolve();
  });
});
function client(uid, admin = false) {
  const app = initializeApp({projectId, apiKey:'fake'},uid);
  apps.push(app);
  const db = getFirestore(app);
  connectFirestoreEmulator(db,'127.0.0.1',port,{mockUserToken:{
    sub:uid,email:admin?'fundacja@d-arka.org':uid+'@example.org',email_verified:true
  }});
  return db;
}
const admin = client('admin',true), ngo = client('ngo'), biz = client('biz'), other = client('other');
const id = randomUUID(), path = 'projects/'+id;
let errors = 0, count = 0;
async function check(label, allow, task) {
  count++;
  try {
    if (allow) await task();
    else await assert.rejects(task, {code:'permission-denied'});
  } catch (e) { errors++; console.error(label,e.message.slice(0,350)); }
}
try {
  for (const [uid,db] of [['ngo',ngo],['biz',biz],['other',other]]) {
    const data = {uid,role:uid==='ngo'?'ngo':'business',organizationName:uid,nip:'1111111111',verificationStatus:'pending',updatedAt:time()};
    const ref = doc(db,'users',uid);
    if (!(await getDoc(ref)).exists()) {
      await setDoc(ref,{...data,email:uid+'@example.org',profileType:'basic',createdAt:time()});
      await setDoc(doc(db,'organizations',uid),data);
    }
    const batch = writeBatch(admin);
    for (const group of ['users','organizations']) batch.update(doc(admin,group,uid),{
      ...data,verificationStatus:'verified',verifiedAt:time()
    });
    await batch.commit();
  }
  const project = {title:'Test',assumptions:'Test',effect:'Test',deadline:'2027',status:'planned',ownerId:'ngo',ownerName:'ngo',interestedBusinesses:[],confirmedBusinesses:[],createdAt:time()};
  await setDoc(doc(ngo,path),project);
  for (const [db,uid] of [[biz,'biz'],[other,'other']])
    await updateDoc(doc(db,path),{interestedBusinesses:arrayUnion(uid),updatedAt:time()});
  await updateDoc(doc(ngo,path),{status:'in-progress',confirmedBusinesses:['biz'],interestedBusinesses:['other'],updatedAt:time()});
  const message = uid => ({senderId:uid,senderName:uid,projectId:id,createdAt:time(),text:'test'});
  await setDoc(doc(ngo,path+'/messages/a'),message('ngo'));
  await check('partner list',true,()=>getDocs(collection(biz,path+'/messages')));
  await check('partner send',true,()=>setDoc(doc(biz,path+'/messages/b'),message('biz')));
  await check('interest list',false,()=>getDocs(collection(other,path+'/messages')));
  await check('interest read',false,()=>getDoc(doc(other,path+'/messages/a')));
  await check('interest send',false,()=>setDoc(doc(other,path+'/messages/c'),message('other')));
  await check('phone',true,()=>updateDoc(doc(ngo,'users/ngo'),{phone:'123',updatedAt:time()}));
  for (const group of ['users','organizations'])
    await check(group+' changed NIP',false,()=>updateDoc(doc(ngo,group,'ngo'),{nip:'2222222222',updatedAt:time()}));
  await check('business project',false,()=>setDoc(doc(biz,'projects',randomUUID()),{...project,ownerId:'biz',ownerName:'biz'}));
  await check('fake notification',false,()=>setDoc(doc(other,'notifications',id),{type:'verification_updated',actorId:'other',recipientId:'ngo',actorName:'Admin',messagePl:'test',messageEn:'test',read:false,createdAt:time()}));
  const event = (type,actorId,recipientId) => ({
    type,actorId,recipientId,actorName:'Aligo',projectId:id,projectTitle:'Test',
    messagePl:type,messageEn:type,read:false,createdAt:time()
  });
  const offer = uid => ({projectId:id,businessId:uid,businessName:uid,amount:10,supportType:'financial',createdAt:time(),updatedAt:time()});
  await check('wrong role offer',false,()=>setDoc(doc(ngo,path+'/offers/ngo'),offer('ngo')));
  await check('fake name',false,()=>setDoc(doc(ngo,'projects',randomUUID()),{...project,ownerName:'Other'}));
  await check('no event',false,()=>setDoc(doc(ngo,'notifications',id),event('status_changed','ngo','biz')));
  await check('offer notification',true,()=>{
    const b=writeBatch(other);
    b.set(doc(other,path+'/offers/other'),offer('other'));
    b.set(doc(other,'notifications',randomUUID()),event('interest_expressed','other','ngo'));
    return b.commit();
  });
  await check('withdrawal',true,()=>{
    const b=writeBatch(other);
    b.update(doc(other,path),{interestedBusinesses:[],updatedAt:time()});
    b.delete(doc(other,path+'/offers/other'));
    b.set(doc(other,'notifications',randomUUID()),event('interest_withdrawn','other','ngo'));
    return b.commit();
  });
  await check('offer and interest',true,()=>{
    const b=writeBatch(other);
    b.update(doc(other,path),{interestedBusinesses:['other'],updatedAt:time()});
    b.set(doc(other,path+'/offers/other'),offer('other'));
    b.set(doc(other,'notifications',randomUUID()),event('interest_expressed','other','ngo'));
    return b.commit();
  });
  await check('confirmation',true,()=>{
    const b=writeBatch(ngo);
    b.update(doc(ngo,path),{interestedBusinesses:[],confirmedBusinesses:['biz','other'],updatedAt:time()});
    b.set(doc(ngo,'notifications',randomUUID()),event('partnership_confirmed','ngo','other'));
    return b.commit();
  });
  for (const tamper of [true,false]) await check('status tamper='+tamper,!tamper,()=>{
    const b=writeBatch(ngo);
    b.update(doc(ngo,path),{status:'completed',updatedAt:time()});
    for(const uid of ['biz','other']) b.set(doc(ngo,'notifications',randomUUID()),{
      ...event('status_changed','ngo',uid),...(tamper?{messagePl:'fake'}:{})
    });
    return b.commit();
  });
  await check('completed chat',true,()=>getDocs(collection(other,path+'/messages')));
  for (const [db,uid,recipient] of [[ngo,'ngo','biz'],[biz,'biz','ngo']]) {
    const key=randomUUID();
    await check(uid+' saves contract',true,()=>{
      const b=writeBatch(db);
      b.set(doc(db,path+'/contracts/'+key),{projectId:id,ngoId:'ngo',businessId:'biz',ngoName:'ngo',businessName:'biz',amount:10,title:'Test',generatedBy:uid,language:'pl',content:'Test',createdAt:time()});
      b.update(doc(db,path),{contractGenerated:true,contractDate:time(),updatedAt:time()});
      b.set(doc(db,'notifications',key),event('contract_saved',uid,recipient));
      return b.commit();
    });
    await check('other partner contract',false,()=>getDoc(doc(other,path+'/contracts/'+key)));
    const ref=doc(uid==='ngo'?biz:ngo,'notifications',key);
    await check('read',true,()=>updateDoc(ref,{read:true}));
    await check('delete',true,()=>deleteDoc(ref));
    await check('replay',false,()=>setDoc(doc(db,'notifications',key),event('contract_saved',uid,recipient)));
  }
  function change(db,patch) {
    const batch=writeBatch(db);
    for(const group of ['users','organizations']) batch.update(doc(db,group,'ngo'),{...patch,updatedAt:time()});
    return batch.commit();
  }
  await check('paired NIP without reset',false,()=>change(ngo,{nip:'3333333333'}));
  await check('paired role without reset',false,()=>change(ngo,{role:'business'}));
  await check('paired address without reset',false,()=>change(ngo,{city:'Test'}));
  await check('paired change',true,()=>change(ngo,{nip:'3333333333',verificationStatus:'pending',verifiedAt:deleteField()}));
  await check('pending publication',false,()=>setDoc(doc(ngo,'projects',randomUUID()),project));
  await check('self approval',false,()=>change(ngo,{verificationStatus:'verified',verifiedAt:time()}));
  await check('admin approval',true,()=>change(admin,{verificationStatus:'verified',verifiedAt:time()}));
  await check('verified publication',true,()=>setDoc(doc(ngo,'projects',randomUUID()),project));
  await check('new organization and profile', true, async()=>{
    const db=client('new');
    const card={uid:'new',role:'business',organizationName:'Test',nip:'',street:'',city:'',postalCode:'',houseNumber:'',firstName:'Name',lastName:'Last',updatedAt:time()};
    const b=writeBatch(db);
    b.set(doc(db,'users/new'),{...card,profileType:'basic',email:'new@example.org',createdAt:time()});
    b.set(doc(db,'organizations/new'),{...card,verificationStatus:'unverified'});
    await b.commit();
  });
  await check('full identity transaction',true,()=>runTransaction(ngo,async tx=>{
    const ref=doc(ngo,'users/ngo');
    const {role,uid,organizationName}= (await tx.get(ref)).data();
    const card={role,uid,organizationName,nip:'4444444444',street:'Test',city:'Test',houseNumber:'2',postalCode:'11-222',firstName:'Test',lastName:'Test',industry:[],foundationDate:'',socialActivityStartDate:'',updatedAt:time(),verificationStatus:'pending'};
    tx.update(ref,{...card,phone:'123',verifiedAt:deleteField()});
    tx.set(doc(ngo,'organizations/ngo'),card);
  }));
  await check('admin notice',true,()=>setDoc(doc(admin,'notifications',randomUUID()),{type:'verification_updated',actorId:'admin',recipientId:'ngo',actorName:'Admin',messagePl:'test',messageEn:'test',read:false,createdAt:time()}));
  console.log(count-errors,'passed,',errors,'failed');
  if (errors) process.exitCode=1;
} finally { clearTimeout(timeout); emulator.kill(); await Promise.all(apps.map(deleteApp)); }
