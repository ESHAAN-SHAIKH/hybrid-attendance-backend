const Notice = require('../models/Notice');

exports.getNotices = async (req, res) => {
    try {
        const notices = await Notice.find().sort({ date: -1 });
        res.json({ success: true, count: notices.length, data: notices });
    } catch (err) {
        res.status(500).json({ error: 'Failed to fetch notices' });
    }
};

exports.createNotice = async (req, res) => {
    try {
        const { title, content, audience, priority } = req.body;

        const notice = await Notice.create({
            title,
            content,
            audience,
            priority
        });

        res.status(201).json({ success: true, data: notice });
    } catch (err) {
        res.status(500).json({ error: 'Failed to create notice' });
    }
};

exports.deleteNotice = async (req, res) => {
    try {
        const notice = await Notice.findById(req.params.id);
        if (!notice) {
            return res.status(404).json({ error: 'Notice not found' });
        }

        await notice.deleteOne();
        res.json({ success: true, message: 'Notice deleted' });
    } catch (err) {
        res.status(500).json({ error: 'Failed to delete notice' });
    }
};
