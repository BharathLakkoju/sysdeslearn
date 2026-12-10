import { problems, allCompanies } from '@/lib/content';
import ProblemLibrary from '@/components/ProblemLibrary';
export const metadata = { title: 'Problems — SysDesign Dojo' };
export default function Page() {
  return <div><h1 className="mb-6 text-3xl font-bold">Problems</h1><ProblemLibrary problems={problems} companies={allCompanies} /></div>;
}
