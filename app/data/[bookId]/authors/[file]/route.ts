import { defineDataHandler } from '@/lib/pageData/dataHandler';
import { SONGBOOK_PAGE } from '@/other/paths';

/**/
export const dynamic = 'force-static';
export const dynamicParams = false;

/** Page data of the author pages. The all-authors page is `/data/<bookId>/authors.json`, one folder up. */
const { generateStaticParams, GET } = defineDataHandler(SONGBOOK_PAGE.AUTHORS);

/**/
export { generateStaticParams, GET };
