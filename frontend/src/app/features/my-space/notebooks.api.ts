import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { apiUrl } from '../../core/api/api-base';
import { GraphNodeDto, GraphResponseDto } from '../../core/api/graph.models';
import { PublicEntity } from '../../core/api/entities.models';

export interface ExportSnapshot {
  book: Omit<Notebook, 'items'> & {
    items: {
      entity: PublicEntity & {
        references: string[];
        exportImage: {
          url: string;
          photoBy: string | null;
          source: string | null;
          license: string | null;
        } | null;
      };
    }[];
  };
  edges: Pick<
    GraphResponseDto['edges'][number],
    'source' | 'target' | 'relationType' | 'justification'
  >[];
}
export interface NotebookNote {
  id: string;
  entityId: string | null;
  updatedAt?: string | null;
  comparedId: string | null;
  body: string;
  x: number | null;
  y: number | null;
}
export interface Notebook {
  _count: { links: number };
  coverEntityId: string | null;
  activeEntityId: string | null;
  comparedEntityId: string | null;
  id: string;
  title: string;
  updatedAt: string;
  items: { entity: PublicEntity }[];
  notes: NotebookNote[];
}
export interface PersonalLink {
  id: string;
  fromId: string;
  toId: string;
  reason: string;
  notebook: { id: string; title: string } | null;
}
@Injectable({ providedIn: 'root' })
export class NotebooksApi {
  private http = inject(HttpClient);
  private url = apiUrl('/me/notebooks');
  setCover(id: string, entityId: string | null) {
    return this.http.patch<void>(this.url + '/' + id + '/cover', { entityId });
  }
  rename(id: string, title: string) {
    return this.http.patch(this.url + '/' + id + '/title', { title });
  }
  selection(id: string, activeEntityId: string | null, comparedEntityId: string | null) {
    return this.http.patch(this.url + '/' + id + '/selection', {
      activeEntityId,
      comparedEntityId,
    });
  }
  snapshot(id: string) {
    return this.http.get<ExportSnapshot>(this.url + '/' + id + '/export');
  }
  addItem(id: string, entity: string) {
    return this.http.post(this.url + '/' + id + '/items/' + entity, {});
  }
  list() {
    return this.http.get<Notebook[]>(this.url);
  }
  create(title: string, entityIds: string[]) {
    return this.http.post<Notebook>(this.url, { title, entityIds });
  }
  graph(scope: string) {
    return this.http.get<
      Omit<GraphResponseDto, 'nodes'> & {
        nodes: (GraphNodeDto & { layer: 'catalog' | 'base' | 'collections' | 'notes' })[];
        links: PersonalLink[];
      }
    >(this.url + '/graph/' + scope);
  }
  note(book: string, data: Omit<NotebookNote, 'id'>, id?: string) {
    const path = this.url + '/' + book + '/notes';
    return id ? this.http.patch(path + '/' + id, data) : this.http.post(path, data);
  }
  deleteNote(book: string, id: string) {
    return this.http.delete(this.url + '/' + book + '/notes/' + id);
  }
  connect(fromId: string, toId: string, reason: string, notebookId?: string) {
    return this.http.post(this.url + '/links', { fromId, toId, reason, notebookId });
  }
  editLink(id: string, reason: string) {
    return this.http.patch(this.url + '/links/' + id, { reason });
  }
  deleteLink(id: string) {
    return this.http.delete(this.url + '/links/' + id);
  }
}
