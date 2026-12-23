const UK = /^(uk-|scotland-|northern-ireland-|england-|wales-)/;
const AU = /^(australia-|nsw-|victoria-|queensland-|western-australia-|south-australia-|tasmania-|act-|northern-territory-)/;
const US = /^us-/;
export function taxHubGroups(items) {
  const groups = [
    { title: 'United Kingdom', items: [] },
    { title: 'Canada', items: [] },
    { title: 'Australia', items: [] },
    { title: 'United States', items: [] }
  ];
  for (const item of items) {
    const slug = item.slug;
    groups[UK.test(slug) ? 0 : AU.test(slug) ? 2 : US.test(slug) ? 3 : 1].items.push(item);
  }
  return groups;
}
