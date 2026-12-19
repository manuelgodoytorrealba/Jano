require('ts-node/register');
const assert = require('node:assert/strict');
const { PrismaService } = require('../src/prisma/prisma.service');
const { publicEntityOffers } = require('../src/commerce/entity-shop.controller');
(async () => { const target = new URL(process.env.DATABASE_URL || ''); if (process.env.NODE_ENV !== 'development' || !['localhost', '127.0.0.1', 'db'].includes(target.hostname) || target.pathname !== '/jano_entity_shop_test') throw new Error('Requires the isolated local jano_entity_shop_test database'); const db = new PrismaService(); let count = 0;
try { await db.$transaction(async tx => {
  const entity = await tx.entity.create({data:{id:'shop-matrix-entity',slug:'shop-matrix-entity',type:'ARTIST',title:'Fixture',status:'PUBLISHED'}});
  const provider = await tx.commerceProvider.create({data:{id:'shop-matrix-provider',name:'Fixture',domain:'matrix.example.test',enabled:true}});
  const offer = await tx.commercialOffer.create({data:{id:'shop-matrix-offer',providerId:provider.id,titleEs:'Prueba',titleEn:'Test',category:'BOOK',destinationUrl:'https://example.test/matrix',status:'PUBLISHED'}});
  await tx.entityCommercialOffer.create({data:{entityId:entity.id,offerId:offer.id,association:'RELATED',status:'PUBLISHED'}});
  async function check(expected) { assert.equal((await publicEntityOffers(tx,entity.slug)).length,expected); count++; }
  process.env.ENTITY_SHOP_ENABLED='false'; await check(0); process.env.ENTITY_SHOP_ENABLED='true'; await check(1);
  for (const status of ['DRAFT']) { await tx.entity.update({where:{id:entity.id},data:{status}}); await check(0); } await tx.entity.update({where:{id:entity.id},data:{status:'PUBLISHED'}});
  await tx.commerceProvider.update({where:{id:provider.id},data:{enabled:false}}); await check(0); await tx.commerceProvider.update({where:{id:provider.id},data:{enabled:true}});
  for (const status of ['DRAFT','DISABLED']) { await tx.commercialOffer.update({where:{id:offer.id},data:{status}}); await check(0); } await tx.commercialOffer.update({where:{id:offer.id},data:{status:'PUBLISHED'}});
  for (const status of ['DRAFT','DISABLED']) { await tx.entityCommercialOffer.update({where:{entityId_offerId:{entityId:entity.id,offerId:offer.id}},data:{status}}); await check(0); } await tx.entityCommercialOffer.update({where:{entityId_offerId:{entityId:entity.id,offerId:offer.id}},data:{status:'PUBLISHED'}});
  await tx.commercialOffer.update({where:{id:offer.id},data:{expiresAt:new Date(Date.now()-1000)}}); await check(0); await tx.commercialOffer.update({where:{id:offer.id},data:{expiresAt:new Date(Date.now()+60000)}}); await check(1);
  await tx.commercialOffer.update({where:{id:offer.id},data:{destinationUrl:'javascript:alert(1)'}}); await check(0); await tx.commercialOffer.update({where:{id:offer.id},data:{destinationUrl:'https://example.test/matrix',affiliateUrl:'https://example.test/affiliate'}});
  const response = await publicEntityOffers(tx,entity.slug); assert.equal(response[0].affiliate,true); assert.equal(response[0].url,'https://example.test/affiliate'); assert.equal('relevanceNote' in response[0],false); count++;
  throw new Error('ROLLBACK_TEST');
}, {timeout:30000}); } catch (e) { if(e.message!=='ROLLBACK_TEST') throw e; } finally { await db.onModuleDestroy(); }
console.log(`Shop integration: ${count} checks passed, transaction rolled back`);
})().catch(e=>{ console.error(e); process.exitCode=1; });
