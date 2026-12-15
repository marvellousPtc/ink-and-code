export function readingDestinations(guest: boolean) {
  return {
    replay: guest ? '/help?demo=replay#demo' : '/library/notes/replay',
    synthesis: guest ? '/help?demo=writing#demo' : '/library/synthesis',
    collection: guest ? '/#collections' : '/admin?bind=1',
    importBook: '/library?upload=book',
    magazine: '/#magazine',
  };
}
