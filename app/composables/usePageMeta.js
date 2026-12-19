export function usePageMeta(label, description) {
  const title = label + ' · Mijn tic & ik'
  const url = 'https://mijn-tic-en-ik.mvaneijgen.nl' + useRoute().path.replace(/\/?$/, '/')
  useHead({ link: [{ rel: 'canonical', href: url }] })
  useSeoMeta({
    title,
    description,
    ogTitle: title,
    ogDescription: description,
    ogUrl: url,
    twitterTitle: title,
    twitterDescription: description,
  })
}
