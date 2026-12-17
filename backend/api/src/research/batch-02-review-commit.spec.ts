import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

type ReviewItem = {
  reviewItemId: string;
  humanDecision: string;
  decisionSource: string;
  status: string;
  apply: boolean;
  promotionTarget: string;
  proposedAction: string;
  relationProposal: unknown;
};
type ReviewArtifact = {
  items: ReviewItem[];
  apply: boolean;
  knowledgeCoreMutated: boolean;
  canonicalRelationsCreated: number;
};
const files = [
  'human-review-packet',
  'human-review-decisions',
  'defer-repair-plan',
  'promotion-plan',
];
const pathFor = (part: string) =>
  resolve(
    process.cwd(),
    '../../artifacts',
    'controlled-entity-enrichment-batch-02-' + part + '.json',
  );
// Never mix a partial private export with the public, anonymized snapshot.
const privateExport = files.some((part) => existsSync(pathFor(part)));
const data: Record<string, ReviewArtifact> = privateExport
  ? Object.fromEntries(files.map((part) => [part, JSON.parse(readFileSync(pathFor(part), 'utf8'))]))
  : JSON.parse(
      readFileSync(resolve(process.cwd(), 'test/fixtures/batch-02-redacted.json'), 'utf8'),
    );

describe(privateExport ? 'Batch 02 review commit artifacts' : 'Batch 02 redacted snapshot', () => {
  const [packet, decisions, deferred, promotion] = files.map((part) => data[part]);

  it('reconciles 60 immutable V3 items with 9/18/33 human decisions', () => {
    expect(new Set(packet.items.map((item) => item.reviewItemId)).size).toBe(60);
    expect(decisions.items).toHaveLength(60);
    expect(
      decisions.items.reduce((counts: Record<string, number>, item) => {
        counts[item.humanDecision] = (counts[item.humanDecision] ?? 0) + 1;
        return counts;
      }, {}),
    ).toEqual({ APPROVE: 9, REJECT: 18, DEFER: 33 });
    expect(decisions.items.every((item) => item.decisionSource === 'USER_CONFIRMED_REVIEW')).toBe(
      true,
    );
  });

  it('keeps deferred work private and pending', () => {
    expect(deferred.items).toHaveLength(33);
    expect(deferred.items.every((item) => item.status === 'PENDING')).toBe(true);
  });

  it('creates a closed non-applying promotion plan only for approved Evidence', () => {
    expect(promotion.apply).toBe(false);
    expect(promotion.items).toHaveLength(9);
    expect(promotion.items.every((item) => item.apply === false)).toBe(true);
    expect(promotion.knowledgeCoreMutated).toBe(false);
    expect(promotion.canonicalRelationsCreated).toBe(0);
  });

  it('keeps item 22 as a relation proposal and does not create a Relation', () => {
    const item = promotion.items.find((entry) => entry.reviewItemId.endsWith('22'))!;
    expect(item.promotionTarget).toBe('RELATION_PROPOSAL');
    expect(item.proposedAction).toBe('REVIEW_RELATION');
    expect(item.relationProposal).toMatchObject({
      targetEntity: { title: 'Paul Cézanne' },
      candidatePredicate: { key: 'INFLUENCED_BY' },
      humanReviewRequired: true,
      apply: false,
    });
  });
});
