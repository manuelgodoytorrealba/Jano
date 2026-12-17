BEGIN;
CREATE TABLE "PublicationVersion" (
  id SERIAL PRIMARY KEY,
  "projectId" TEXT NOT NULL REFERENCES "ResearchProject"(id) ON DELETE CASCADE ON UPDATE CASCADE,
  title TEXT NOT NULL, objective TEXT, scope TEXT, "coverImageUrl" TEXT,
  "publishedAt" TIMESTAMP(3) NOT NULL,
  sections JSONB NOT NULL, bibliography JSONB NOT NULL, entities JSONB NOT NULL, relations JSONB NOT NULL
);
CREATE INDEX "PublicationVersion_projectId_id_idx" ON "PublicationVersion"("projectId", id);

-- The initial import and explicit publication share a single allow-list.
CREATE FUNCTION jano_publish_version(p "ResearchProject") RETURNS void LANGUAGE sql AS $$
  INSERT INTO "PublicationVersion" ("projectId",title,objective,scope,"coverImageUrl","publishedAt",
    sections, bibliography, entities, relations)
  SELECT p.id,p.title,p.objective,p.scope,p."coverImageUrl",COALESCE(p."publishedAt",p."updatedAt"),
    COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'id', s.id, 'title', s.title, 'objective', s.objective, 'imageUrl', s."imageUrl",
        'sortOrder', s."sortOrder", 'revisionId', r.id, 'content', r.content, 'draftTitle', d.title
      ) ORDER BY s."parentSectionId",s."sortOrder",s.id)
      FROM "ResearchOutlineSection" s
      LEFT JOIN LATERAL (
        SELECT id,title,"currentRevisionId" FROM "ResearchDraft"
        WHERE "sectionId"=s.id AND "projectId"=p.id AND "archivedAt" IS NULL
        ORDER BY "updatedAt" DESC,id DESC LIMIT 1
      ) d ON true
      LEFT JOIN "ResearchDraftRevision" r ON r.id=d."currentRevisionId" AND r."draftId"=d.id
      WHERE s."projectId"=p.id
    ),'[]'),
    COALESCE((
      SELECT jsonb_agg(jsonb_build_object('source',jsonb_build_object(
        'id',s.id,'type',s.type,'title',s.title,'author',s.author,'publisher',s.publisher,'year',s.year,'url',s.url
      )) ORDER BY ps."createdAt",s.id)
      FROM "ResearchProjectSource" ps JOIN "Source" s ON ps."sourceId"=s.id WHERE ps."projectId"=p.id
    ),'[]'),
    COALESCE((
      SELECT jsonb_agg(jsonb_build_object('id',e.id,'title',e.title,'summary',e.summary,
        'kind',e.kind,'canonicalEntityId',e."canonicalEntityId") ORDER BY e.id)
      FROM "ResearchEntity" e JOIN "Entity" c ON c.id=e."canonicalEntityId" AND c.status='PUBLISHED'
      WHERE e."projectId"=p.id AND e."reviewState"='REVIEWED'
    ),'[]'),
    COALESCE((
      SELECT jsonb_agg(jsonb_build_object('id',r.id,'explanation',r.explanation,
        'fromId',r."fromEntityId",'toId',r."toEntityId",'relationType',
        CASE WHEN t.id IS NOT NULL THEN jsonb_build_object('id',t.id,'label',t.label,'key',t.key,'directed',t.directed) END
      ) ORDER BY r.id)
      FROM "ResearchRelation" r LEFT JOIN "RelationType" t ON r."relationTypeId"=t.id
      WHERE r."projectId"=p.id AND r."reviewState"='REVIEWED'
    ),'[]')
  WHERE p.status='PUBLISHED';
$$;

CREATE FUNCTION jano_capture_publication() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.status='PUBLISHED' AND (TG_OP='INSERT' OR OLD.status IS DISTINCT FROM NEW.status
      OR OLD."publishedAt" IS DISTINCT FROM NEW."publishedAt") THEN
    PERFORM jano_publish_version(NEW);
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER capture_publication AFTER INSERT OR UPDATE OF status,"publishedAt" ON "ResearchProject"
FOR EACH ROW EXECUTE FUNCTION jano_capture_publication();
SELECT jano_publish_version(p) FROM "ResearchProject" p WHERE p.status='PUBLISHED';

CREATE FUNCTION jano_reject_version_edit() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'Published versions are immutable';
END $$;
CREATE TRIGGER reject_version_edit BEFORE UPDATE ON "PublicationVersion"
FOR EACH ROW EXECUTE FUNCTION jano_reject_version_edit();
COMMIT;
