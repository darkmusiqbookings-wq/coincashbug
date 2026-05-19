const fs = require('fs');
const path = 'C:/Users/FakhirGoatt/.gemini/antigravity/brain/bfb0b99f-b807-4138-b0c7-0921bc346abc/.system_generated/logs/overview.txt';
const lines = fs.readFileSync(path, 'utf8').split('\n');
lines.forEach(line => {
  if(line.includes('TargetContent') && line.includes('CRYPTO_PRODUCTS')) {
    const match = line.match(/"TargetContent":"(.+?)"/);
    if(match) console.log(match[1]);
  }
});
