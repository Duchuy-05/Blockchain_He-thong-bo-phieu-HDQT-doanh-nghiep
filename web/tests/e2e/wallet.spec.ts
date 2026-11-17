import { test, expect } from '@playwright/test';
const admin = '0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266';
test('wrong chain, account changes and rejected transaction stay truthful', async ({page}) => {
 await page.addInitScript(({admin}) => {
 let account=admin,chain='0x1';const listeners:Record<string,Function[]>={};
 const emit=(event:string,value:any)=>{for(const f of listeners[event]||[])f(value);};
 const provider={isRabby:true,on:(e:string,f:Function)=>(listeners[e]??=[]).push(f),removeListener:(e:string,f:Function)=>listeners[e]=listeners[e]?.filter(x=>x!==f),request:async({method,params}:any)=>{
 if(method==='eth_requestAccounts'||method==='eth_accounts')return account?[account]:[];
 if(method==='eth_chainId')return chain;
 if(method==='wallet_switchEthereumChain'){chain=params[0].chainId;emit('chainChanged',chain);return null;}
 if(method==='eth_sendTransaction')throw {code:4001,message:'User rejected request'};
 const res=await fetch('http://127.0.0.1:8545',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:1,method,params:params||[]})});const data=await res.json();if(data.error)throw data.error;return data.result;
 }};(window as any).ethereum=provider;(window as any).changeTestAccount=(a:string)=>{account=a;emit('accountsChanged',[a]);};window.addEventListener('eip6963:requestProvider',()=>window.dispatchEvent(new CustomEvent('eip6963:announceProvider',{detail:{info:{rdns:'io.rabby'},provider}})));
 },{admin});
 await page.goto('/');await page.getByRole('button',{name:'Kết nối Rabby'}).click();await expect(page.getByText(/Ví cần chuyển sang chain/)).toBeVisible();await page.getByRole('button',{name:'Chuyển mạng',exact:true}).click();await expect(page.getByText(/Ví cần chuyển sang chain/)).toHaveCount(0);
 await page.getByRole('navigation').getByText('Cổ đông').click();await page.getByRole('button',{name:'Kích hoạt quyền biểu quyết',exact:true}).click();await expect(page.getByRole('alert')).toContainText('từ chối');await expect(page.getByRole('status')).toHaveCount(0);
 await page.evaluate(()=> (window as any).changeTestAccount('0x0000000000000000000000000000000000000123'));
 await expect(page.getByRole('heading',{name:'Phát hành cổ phần'})).toHaveCount(0);await expect(page.getByRole('button',{name:/0x0000/})).toBeVisible();
});
