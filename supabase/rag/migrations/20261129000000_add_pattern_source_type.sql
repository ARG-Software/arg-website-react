alter table public.rag_sources drop constraint rag_sources_source_type_check;

alter table public.rag_sources add constraint rag_sources_source_type_check check (
  source_type in (
    'homepage',
    'about',
    'project',
    'partner',
    'careers',
    'working_with_us',
    'faq',
    'blog_post',
    'pattern',
    'local_document',
    'external_page'
  )
);

update public.rag_sources
set source_type = 'pattern'
where source_type = 'homepage' and source_key like 'pattern-%';
