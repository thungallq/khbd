import fs from 'fs';
import FormData from 'form-data';
import fetch from 'node-fetch';

async function run() {
  const form = new FormData();
  form.append('lessonName', 'Test');
  form.append('subject', 'Test');
  form.append('grade', 'Test');
  form.append('periods', '1');
  
  // Create a dummy PDF of 1MB
  const dummyPdf = Buffer.alloc(1024 * 1024, 'a');
  form.append('files', dummyPdf, { filename: 'dummy.pdf', contentType: 'application/pdf' });

  const res = await fetch('http://localhost:3000/api/generate-plan', {
    method: 'POST',
    body: form
  });

  console.log(res.status, res.headers.get('content-type'));
  const text = await res.text();
  console.log(text.substring(0, 200));
}
run();
