import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';

async function getJson(server, path) {
  const { port } = server.address();
  const res = await fetch(`http://127.0.0.1:${port}${path}`);
  return { status: res.status, json: await res.json() };
}

describe('known-truths (independent secondary sources)', () => {
  let server;

  before(async () => {
    const { app } = createApp({ rateLimit: false, quiet: true });
    server = app.listen(0, '127.0.0.1');
    await new Promise((r) => server.once('listening', r));
  });

  after(async () => {
    await new Promise((r) => server.close(r));
  });

  // Source: https://en.wikipedia.org/wiki/2011_census_of_India
  // Quote: "Most populous state Uttar Pradesh (199,812,341)"
  it('Uttar Pradesh population is 199,812,341', async () => {
    const { status, json } = await getJson(server, '/v1/states/09');
    assert.equal(status, 200);
    assert.equal(json.data.strata.total.population.persons, 199812341);
  });

  // Source: https://en.wikipedia.org/wiki/2011_census_of_India
  // Quote: "Least populous state Sikkim (610,577)"
  it('Sikkim population is 610,577', async () => {
    const { status, json } = await getJson(server, '/v1/states/11');
    assert.equal(status, 200);
    assert.equal(json.data.strata.total.population.persons, 610577);
  });

  // Source: https://en.wikipedia.org/wiki/2011_census_of_India
  // Quote: "The overall sex ratio of the population is 943 females for every 1,000 males in 2011."
  it('India overall sex ratio rounds to 943 females per 1,000 males', async () => {
    const { status, json } = await getJson(server, '/v1/meta');
    assert.equal(status, 200);
    assert.equal(Math.round(json.data.national.strata.total.derived.sex_ratio), 943);
  });

  // Source: https://en.wikipedia.org/wiki/2011_census_of_India
  // Quote: "16,027,412 17,378,649 1,084 94.00% 17,445,506 15,932,171" (Kerala row)
  it('Kerala effective literacy rate is 94.00% with 16,027,412 males and 17,378,649 females', async () => {
    const { status, json } = await getJson(server, '/v1/states/32');
    assert.equal(status, 200);
    assert.equal(json.data.strata.total.population.males, 16027412);
    assert.equal(json.data.strata.total.population.females, 17378649);
    assert.equal(json.data.strata.total.derived.effective_literacy_rate_pct, 94);
  });

  // Source: https://en.wikipedia.org/wiki/2011_census_of_India
  // Quote: "Of the 1.21 billion Indians, 833 million (68.84%) live in rural areas while 377 million stay in urban areas."
  it('India rural population is ~833M and urban population is ~377M', async () => {
    const { status, json } = await getJson(server, '/v1/meta');
    assert.equal(status, 200);
    assert.equal(Math.round(json.data.national.strata.rural.population.persons / 1e6), 834);
    assert.equal(Math.round(json.data.national.strata.urban.population.persons / 1e6), 377);
  });
});
