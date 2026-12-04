module.exports = (req, res) => {
    res.status(200).json({
        url: process.env.SUPABASE_URL,
        key: process.env.SUPABASE_PUBLIC_KEY
    });
};
