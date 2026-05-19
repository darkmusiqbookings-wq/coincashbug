const fs = require('fs');

const names = ['Carlos M.', 'Ana B.', 'João P.', 'Maria F.', 'David L.', 'Fatima S.', 'Ricardo T.', 'Isabel C.', 'Pedro N.', 'Luisa V.', 'Manuel A.', 'Sofia R.', 'Tiago K.', 'Beatriz G.', 'Nuno F.', 'Rui M.', 'Catarina A.', 'Hugo P.', 'Teresa L.', 'Miguel S.', 'Bruno M.', 'Diana C.', 'Andre F.', 'Rita P.', 'Vitor S.'];
const amounts = [300, 500, 750, 1000, 1500, 2000, 2500, 3000, 5000, 8000, 10000, 15000, 20000, 30000, 40000, 50000];
const products = ['BTC', 'ETH', 'USDT', 'BNB', 'SOL', 'USDC', 'stETH', 'TRX', 'MATIC'];

let newArray = [];
for(let i=0; i<100; i++) {
  const isInvest = Math.random() > 0.5;
  const name = names[Math.floor(Math.random()*names.length)];
  const amount = amounts[Math.floor(Math.random()*amounts.length)];
  if(isInvest) {
    const product = products[Math.floor(Math.random()*products.length)];
    newArray.push(`  { type:'invest', name:'${name}', amount:${amount}, product:'${product}' }`);
  } else {
    newArray.push(`  { type:'withdraw', name:'${name}', amount:${amount} }`);
  }
}

const dbContent = fs.readFileSync('c:\\\\Users\\\\FakhirGoatt\\\\Desktop\\\\COIN\\\\db.js', 'utf8');

const regex = /const SOCIAL_PROOF = \\[\\s\\S]*?\\];/;
const replacement = `const SOCIAL_PROOF = [\\n${newArray.join(',\\n')}\\n];`;

const newDbContent = dbContent.replace(regex, replacement);

fs.writeFileSync('c:\\\\Users\\\\FakhirGoatt\\\\Desktop\\\\COIN\\\\db.js', newDbContent);
console.log('done');
