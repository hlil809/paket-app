const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_KEY);

module.exports = async (req, res) => {
    if (req.method !== 'POST') return res.status(405).end();

    try {
        const orderData = req.body;

        const { data: rate, error: rateErr } = await supabase
            .from('shipping_rates')
            .select('*')
            .eq('id', orderData.rateId)
            .single();

        if (rateErr || !rate) return res.status(400).json({ error: 'Invalid shipping rate' });

        const trackingId = `SHP-${new Date().getFullYear()}-${Math.floor(10000 + Math.random() * 90000)}`;

        const session = await stripe.checkout.sessions.create({
            payment_method_types: ['card', 'paypal', 'klarna'],
            line_items: [{
                price_data: {
                    currency: 'eur',
                    product_data: {
                        name: `${rate.carrier_name} (${orderData.destination} - ${orderData.weight} kg)`,
                        description: `Tracking ID: ${trackingId}`,
                    },
                    unit_amount: Math.round(rate.market_price * 100),
                },
                quantity: 1,
            }],
            mode: 'payment',
            success_url: `${req.headers.origin}/?success=true&id=${trackingId}`,
            cancel_url: `${req.headers.origin}/?canceled=true`,
        });

        await supabase.from('orders').insert([{
            id: trackingId,
            sender_name: orderData.sender.name,
            sender_address: orderData.sender.address,
            sender_phone: orderData.sender.phone,
            receiver_name: orderData.receiver.name,
            receiver_address: orderData.receiver.address,
            receiver_phone: orderData.receiver.phone,
            destination: orderData.destination,
            weight: orderData.weight,
            dimensions: orderData.dimensions,
            notes: orderData.notes,
            carrier: rate.carrier_name,
            price_paid: rate.market_price,
            handoff: orderData.handoff,
            payment_status: 'paid',
            stripe_session_id: session.id
        }]);

        res.status(200).json({ url: session.url });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};
