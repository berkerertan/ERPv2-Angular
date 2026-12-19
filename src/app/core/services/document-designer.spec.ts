import { TestBed } from '@angular/core/testing';
import { DEFAULT_DOC_TEMPLATES, DocumentDesignerService } from './document-designer.service';

describe('DocumentDesignerService (Katman H — Belge Tasarım Editörü)', () => {
  let service: DocumentDesignerService;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({});
    service = TestBed.inject(DocumentDesignerService);
  });

  it('blokları sürükle-bırak sırasına göre kayıpsız yeniden sıralar', () => {
    const blocks = DEFAULT_DOC_TEMPLATES.invoice.blocks;
    const reordered = service.reorderBlocks(blocks, 0, 2);
    expect(reordered.length).toBe(blocks.length);
    expect(reordered[2].id).toBe('header');
    expect(reordered[0].id).toBe('party');
  });

  it('şablonu kaydeder, listeler ve siler', () => {
    const before = service.savedTemplates().length;
    const saved = service.saveTemplate({
      ...DEFAULT_DOC_TEMPLATES.invoice,
      name: 'Özel VIP Fatura Tasarımı'
    });
    expect(service.savedTemplates().length).toBe(before + 1);
    service.deleteTemplate(saved.id);
    expect(service.savedTemplates().length).toBe(before);
  });

  it('yazdırılabilir A4 HTML çıktısında XSS karakterlerini güvenli şekilde kaçırır', () => {
    const html = service.buildPrintableHtml({
      ...DEFAULT_DOC_TEMPLATES.invoice,
      companyTitle: 'Multifo <script>alert(1)</script> A.Ş.',
      watermark: 'TASLAK'
    });
    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(html).toContain('TASLAK');
  });
});
