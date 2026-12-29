import {chromium} from 'playwright'
let b=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',args:['--no-sandbox']})
try{
let page=await b.newPage()
page.on('pageerror',e=>console.log(e.message))
await page.goto('http://localhost:8787/demo')
await page.getByText('Scan Prescription').click()
let image=await page.evaluate(()=>{let c=document.createElement('canvas');c.width=900;c.height=200;let g=c.getContext('2d');g.fillStyle='white';g.fillRect(0,0,900,200);g.fillStyle='black';g.font='72px sans-serif';g.fillText('Example 500 mg',20,120);return c.toDataURL().split(',')[1]})
await page.getByLabel('Upload prescription').setInputFiles({name:'test.png',mimeType:'image/png',buffer:Buffer.from(image,'base64')})
await page.getByText('Read text').click()
await page.getByText(/OCR confidence/).waitFor({timeout:15000})
await page.getByText('Review suggested details').click()
if(!/500/.test(await page.getByLabel('Strength').inputValue()))throw Error('OCR mismatch')
console.log('OCR passed')
}finally{await b.close()}
