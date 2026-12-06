import { useParams } from 'react-router-dom'
import PageEditor from '../components/pages/PageEditor'

const PageEditorPage = () => {
    const { id } = useParams()
    return <PageEditor pageId={id} />
}

export default PageEditorPage
