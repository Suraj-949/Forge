const express = require('express');
const pageController = require('../controllers/page.controller');
const { authMiddleware } = require('../middleware/auth.middleware');

const router = express.Router();

router.use(authMiddleware);
router.get('/search', pageController.searchPages);
router.get('/journal/:date', pageController.getJournalEntry);
router.put('/journal/:date', pageController.createJournalEntry);
router.get('/templates', pageController.getTemplates);
router.post('/templates', pageController.createTemplate);
router.post('/from-template', pageController.createFromTemplate);
router.get('/linked/:entityType/:entityId', pageController.getPagesForEntity);
router.get('/', pageController.getPages);
router.post('/', pageController.createPage);
router.get('/:id/links', pageController.getPageLinks);
router.post('/:id/links', pageController.addPageLink);
router.delete('/:id/links/:entityType/:entityId', pageController.removePageLink);
router.post('/:id/archive', pageController.archivePage);
router.post('/:id/restore', pageController.restorePage);
router.post('/:id/duplicate', pageController.duplicatePage);
router.get('/:id', pageController.getPage);
router.patch('/:id', pageController.updatePage);
router.delete('/:id', pageController.deletePage);

module.exports = router;
