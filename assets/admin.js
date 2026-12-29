( function ( wp, config ) {
	'use strict';

	const { __, _n, sprintf } = wp.i18n;
	const app = document.getElementById( 'cleolabs-pc-app' );
	if ( ! app ) {
		return;
	}

	const API = '/cleolabs-pc/v1';
	const POLL_MS = 5000;
	const MEETING_URL = 'https://www.cleolabs.co/en/meet';
	const STEPS = [ __( 'Product', 'cleolabs-product-compliance-for-woocommerce' ), __( 'Information', 'cleolabs-product-compliance-for-woocommerce' ), __( 'Country', 'cleolabs-product-compliance-for-woocommerce' ), __( 'Details', 'cleolabs-product-compliance-for-woocommerce' ), __( 'Report', 'cleolabs-product-compliance-for-woocommerce' ) ];
	const MAIN_FIELDS = [
		{ key: 'name', label: __( 'Product name', 'cleolabs-product-compliance-for-woocommerce' ), required: true },
		{ key: 'description', label: __( 'What is this product used for?', 'cleolabs-product-compliance-for-woocommerce' ), rows: 4, required: true },
		{ key: 'composition', label: __( 'Composition / materials', 'cleolabs-product-compliance-for-woocommerce' ), rows: 2 },
		{ key: 'audience', label: __( 'Who uses it?', 'cleolabs-product-compliance-for-woocommerce' ), placeholder: __( 'For example: children under 3', 'cleolabs-product-compliance-for-woocommerce' ) },
	];
	const MORE_FIELDS = [
		{ key: 'category', label: __( 'Category', 'cleolabs-product-compliance-for-woocommerce' ) },
		{ key: 'brand', label: __( 'Brand', 'cleolabs-product-compliance-for-woocommerce' ) },
		{ key: 'reference', label: __( 'Reference / SKU', 'cleolabs-product-compliance-for-woocommerce' ) },
		{ key: 'packaging', label: __( 'Packaging', 'cleolabs-product-compliance-for-woocommerce' ) },
	];
	const MAIN_COUNTRIES = [ 'FR', 'DE', 'ES', 'IT', 'GB', 'US', 'CA', 'JP', 'CH', 'AU' ];
	const SCENARIOS = [
		[ 'new-market', __( 'I already sell it', 'cleolabs-product-compliance-for-woocommerce' ), __( 'I am opening a new country.', 'cleolabs-product-compliance-for-woocommerce' ) ],
		[ 'new-product', __( 'I am developing it', 'cleolabs-product-compliance-for-woocommerce' ), __( 'I am preparing its first launch.', 'cleolabs-product-compliance-for-woocommerce' ) ],
		[ 'manufacturer', __( 'I import it', 'cleolabs-product-compliance-for-woocommerce' ), __( 'I sell it under my own brand.', 'cleolabs-product-compliance-for-woocommerce' ) ],
	];
	const STATUS = {
		draft: __( 'Not started', 'cleolabs-product-compliance-for-woocommerce' ),
		researching: __( 'In progress', 'cleolabs-product-compliance-for-woocommerce' ),
		ready: __( 'Ready', 'cleolabs-product-compliance-for-woocommerce' ),
		partial: __( 'Ready, to be completed', 'cleolabs-product-compliance-for-woocommerce' ),
		failed: __( 'Failed', 'cleolabs-product-compliance-for-woocommerce' ),
	};
	const CATEGORIES = [
		[ 'safety', __( 'Safety and testing', 'cleolabs-product-compliance-for-woocommerce' ), [ 'qualification', 'safety', 'tests' ] ],
		[ 'chemicals', __( 'Chemicals and composition', 'cleolabs-product-compliance-for-woocommerce' ), [ 'substances' ] ],
		[ 'documents', __( 'Documents and registrations', 'cleolabs-product-compliance-for-woocommerce' ), [ 'documentation', 'notifications', 'localactor' ] ],
		[ 'labelling', __( 'Labelling and claims', 'cleolabs-product-compliance-for-woocommerce' ), [ 'labels', 'claims' ] ],
		[ 'epr', __( 'Packaging and recycling', 'cleolabs-product-compliance-for-woocommerce' ), [ 'packaging', 'EPR' ] ],
		[ 'trade', __( 'Customs and after-sales', 'cleolabs-product-compliance-for-woocommerce' ), [ 'import', 'traceability', 'postmarket' ] ],
	];

	let screen = 0;

	function el( tag, props, ...children ) {
		const node = document.createElement( tag );
		Object.entries( props || {} ).forEach( ( [ key, value ] ) => {
			if ( key.startsWith( 'on' ) ) {
				node.addEventListener( key.slice( 2 ), value );
			} else if ( key in node && key !== 'list' ) {
				node[ key ] = value;
			} else {
				node.setAttribute( key, value );
			}
		} );
		node.append( ...children.flat( Infinity ).filter( ( child ) => child !== null && child !== undefined && child !== false ) );
		return node;
	}

	function show( ...children ) {
		screen++;
		app.replaceChildren( ...children.filter( Boolean ) );
		return screen;
	}

	const api = ( path, data ) => wp.apiFetch( { path: API + path, method: data ? 'POST' : 'GET', data } );
	const countryName = ( code ) => ( config.countries[ code ] || code ).replace( / \((UK|US)\)$/, '' );
	const flag = ( code ) => String.fromCodePoint( ...[ ...code ].map( ( letter ) => 127397 + letter.charCodeAt( 0 ) ) );
	const button = ( label, onclick, kind ) => el( 'button', { type: 'button', className: 'cleolabs-pc-' + ( kind || 'link' ), onclick }, label );
	const submitButton = ( label ) => el( 'button', { type: 'submit', className: 'cleolabs-pc-primary' }, label );
	const loading = ( text ) => el( 'p', { className: 'cleolabs-pc-loading', role: 'status' }, el( 'span', { className: 'cleolabs-pc-spinner' } ), text );
	const problem = ( error ) => el( 'p', { className: 'cleolabs-pc-error', role: 'alert' }, ( error && error.message ) || __( 'Something went wrong. Try again.', 'cleolabs-product-compliance-for-woocommerce' ) );
	const panel = ( ...children ) => el( 'section', { className: 'cleolabs-pc-panel' }, ...children );
	const footer = ( ...children ) => el( 'div', { className: 'cleolabs-pc-footer' }, ...children );
	const heading = ( title, text ) => el( 'div', { className: 'cleolabs-pc-heading' }, el( 'h2', {}, title ), text ? el( 'p', {}, text ) : null );
	const picture = ( url, name ) => ( url ? el( 'img', { className: 'cleolabs-pc-thumb', src: url, alt: '' } ) : el( 'span', { className: 'cleolabs-pc-thumb', 'aria-hidden': 'true' }, ( name || '?' ).trim().charAt( 0 ).toUpperCase() ) );

	const money = ( price ) => new Intl.NumberFormat( document.documentElement.lang || 'en', { style: 'currency', currency: price.currency, minimumFractionDigits: price.amountCents % 100 ? 2 : 0 } ).format( price.amountCents / 100 );

	function offerText( offer ) {
		return sprintf(
			offer.freeAvailable
				/* translators: %s: price of one check. */
				? __( 'Your first check is free. After that, each check costs %s, VAT included: one product, one country.', 'cleolabs-product-compliance-for-woocommerce' )
				/* translators: %s: price of one check. */
				: __( 'Each check costs %s, VAT included: one product, one country.', 'cleolabs-product-compliance-for-woocommerce' ),
			money( offer.price )
		);
	}

	function steps( current ) {
		return el(
			'ol',
			{ className: 'cleolabs-pc-steps' },
			STEPS.map( ( label, index ) => {
				const item = el( 'li', { className: index < current ? 'is-done' : '' }, el( 'span', {}, index < current ? '✓' : String( index + 1 ) ), label );
				if ( index === current ) {
					item.setAttribute( 'aria-current', 'step' );
				}
				return item;
			} )
		);
	}

	function setAddress( params ) {
		const url = new URL( config.pageUrl );
		Object.entries( params ).forEach( ( [ key, value ] ) => url.searchParams.set( key, value ) );
		window.history.replaceState( null, '', url );
	}

	function field( { key, label, rows, required, type, placeholder }, value ) {
		const id = 'cleolabs-pc-' + key;
		const props = { id, name: key, required: !! required, placeholder: placeholder || '', value };
		return el( 'p', { className: 'cleolabs-pc-field' }, el( 'label', { htmlFor: id }, label, required ? ' *' : '' ), rows ? el( 'textarea', { ...props, rows } ) : el( 'input', { ...props, type: type || 'text' } ) );
	}

	function choice( name, value, checked, ...content ) {
		return el( 'label', { className: 'cleolabs-pc-choice' }, el( 'input', { type: 'radio', name, value, checked } ), ...content );
	}

	function home() {
		setAddress( {} );
		const results = el( 'div', { className: 'cleolabs-pc-products' }, loading( __( 'Loading your products…', 'cleolabs-product-compliance-for-woocommerce' ) ) );
		const checks = el( 'div', {}, loading( __( 'Loading your checks…', 'cleolabs-product-compliance-for-woocommerce' ) ) );
		const offer = el( 'p', { className: 'cleolabs-pc-offer' } );
		const search = el( 'input', { type: 'search', id: 'cleolabs-pc-search', placeholder: __( 'Search by name or SKU', 'cleolabs-product-compliance-for-woocommerce' ) } );
		search.setAttribute( 'aria-label', __( 'Search by name or SKU', 'cleolabs-product-compliance-for-woocommerce' ) );
		let timer;
		let latest = 0;

		async function find() {
			const request = ++latest;
			try {
				const products = await api( '/products?search=' + encodeURIComponent( search.value.trim() ) );
				if ( request === latest ) {
					results.replaceChildren(
						...( products.length
							? products.map( ( product ) => el( 'button', { type: 'button', className: 'cleolabs-pc-product', onclick: () => review( product.id ) }, picture( product.image, product.name ), el( 'span', {}, el( 'strong', {}, product.name ), product.sku ? el( 'small', {}, product.sku ) : null ) ) )
							: [ el( 'p', { className: 'cleolabs-pc-muted' }, __( 'No product found.', 'cleolabs-product-compliance-for-woocommerce' ) ) ] )
					);
				}
			} catch ( error ) {
				results.replaceChildren( problem( error ) );
			}
		}
		search.addEventListener( 'input', () => {
			clearTimeout( timer );
			timer = setTimeout( find, 300 );
		} );

		show(
			steps( 0 ),
			panel( heading( __( 'Which product do you want to check?', 'cleolabs-product-compliance-for-woocommerce' ) ), offer, search, results ),
			panel( heading( __( 'Your checks', 'cleolabs-product-compliance-for-woocommerce' ) ), checks )
		);
		find();
		api( '/offer' )
			.then( ( answer ) => {
				offer.textContent = offerText( answer );
			} )
			.catch( ( error ) => offer.replaceChildren( problem( error ) ) );
		api( '/checks' )
			.then( ( list ) => checks.replaceChildren( ...( list.length ? list.map( checkRow ) : [ el( 'p', { className: 'cleolabs-pc-muted' }, __( 'Your product checks will appear here.', 'cleolabs-product-compliance-for-woocommerce' ) ) ] ) ) )
			.catch( ( error ) => checks.replaceChildren( problem( error ) ) );
	}

	function checkRow( check ) {
		return el(
			'button',
			{ type: 'button', className: 'cleolabs-pc-row', onclick: () => open( check.id ) },
			el( 'span', {}, el( 'strong', {}, check.product ), el( 'small', {}, check.markets.map( ( code ) => flag( code ) + ' ' + countryName( code ) ).join( ', ' ), check.createdAt ? ' · ' + new Date( check.createdAt ).toLocaleDateString() : '' ) ),
			el( 'span', { className: 'cleolabs-pc-pill is-' + check.status }, STATUS[ check.status ] || check.status )
		);
	}

	async function review( productId ) {
		const current = show( steps( 1 ), panel( loading( __( 'Reading the product…', 'cleolabs-product-compliance-for-woocommerce' ) ) ) );
		setAddress( { product: productId } );
		try {
			const draft = await api( '/products/' + productId );
			if ( current === screen ) {
				informationStep( { draft, scenario: 'new-market', market: '', contactName: config.name, contactEmail: config.email } );
			}
		} catch ( error ) {
			if ( current === screen ) {
				show( steps( 1 ), panel( problem( error ), footer( button( __( 'Back', 'cleolabs-product-compliance-for-woocommerce' ), home ) ) ) );
			}
		}
	}

	function informationStep( flow ) {
		const form = el(
			'form',
			{ className: 'cleolabs-pc-panel' },
			el( 'div', { className: 'cleolabs-pc-subject' }, picture( flow.draft.image, flow.draft.name ), heading( __( 'Is this correct?', 'cleolabs-product-compliance-for-woocommerce' ), __( 'Read from your product sheet. The more precise it is, the better the report. Your product is not modified.', 'cleolabs-product-compliance-for-woocommerce' ) ) ),
			MAIN_FIELDS.map( ( item ) => field( item, flow.draft[ item.key ] || '' ) ),
			el( 'details', { className: 'cleolabs-pc-more' }, el( 'summary', {}, __( 'More information (optional)', 'cleolabs-product-compliance-for-woocommerce' ) ), el( 'div', { className: 'cleolabs-pc-grid' }, MORE_FIELDS.map( ( item ) => field( item, flow.draft[ item.key ] || '' ) ) ) ),
			footer( button( __( 'Back', 'cleolabs-product-compliance-for-woocommerce' ), home ), submitButton( __( 'Continue', 'cleolabs-product-compliance-for-woocommerce' ) ) )
		);
		form.addEventListener( 'submit', ( event ) => {
			event.preventDefault();
			countryStep( { ...flow, draft: { ...flow.draft, ...Object.fromEntries( new FormData( form ) ) } } );
		} );
		show( steps( 1 ), form );
		window.scrollTo( 0, 0 );
	}

	function countryStep( flow ) {
		const others = Object.entries( config.countries )
			.filter( ( [ code ] ) => ! MAIN_COUNTRIES.includes( code ) )
			.sort( ( a, b ) => a[ 1 ].localeCompare( b[ 1 ] ) );
		const other = el( 'select', { id: 'cleolabs-pc-other', name: 'other' }, el( 'option', { value: '' }, __( 'Another country', 'cleolabs-product-compliance-for-woocommerce' ) ), others.map( ( [ value, name ] ) => el( 'option', { value }, name ) ) );
		other.setAttribute( 'aria-label', __( 'Another country', 'cleolabs-product-compliance-for-woocommerce' ) );
		other.value = MAIN_COUNTRIES.includes( flow.market ) ? '' : flow.market;
		const countries = el( 'div', { className: 'cleolabs-pc-countries', role: 'radiogroup' }, MAIN_COUNTRIES.map( ( code ) => choice( 'market', code, code === flow.market, el( 'span', { className: 'cleolabs-pc-flag', 'aria-hidden': 'true' }, flag( code ) ), countryName( code ) ) ) );
		countries.setAttribute( 'aria-label', __( 'Country', 'cleolabs-product-compliance-for-woocommerce' ) );
		const message = el( 'div', {} );
		const submit = submitButton( __( 'Continue', 'cleolabs-product-compliance-for-woocommerce' ) );
		const form = el(
			'form',
			{ className: 'cleolabs-pc-panel' },
			heading( __( 'Where do you want to sell it?', 'cleolabs-product-compliance-for-woocommerce' ), flow.draft.name ),
			countries,
			other,
			el( 'h3', {}, __( 'Your situation', 'cleolabs-product-compliance-for-woocommerce' ) ),
			el( 'div', { className: 'cleolabs-pc-scenarios' }, SCENARIOS.map( ( [ value, title, text ] ) => choice( 'scenario', value, value === flow.scenario, el( 'span', {}, el( 'strong', {}, title ), el( 'small', {}, text ) ) ) ) ),
			el( 'h3', {}, __( 'Who receives the report?', 'cleolabs-product-compliance-for-woocommerce' ) ),
			el( 'div', { className: 'cleolabs-pc-grid' }, field( { key: 'contactName', label: __( 'Your name', 'cleolabs-product-compliance-for-woocommerce' ), required: true }, flow.contactName ), field( { key: 'contactEmail', label: __( 'Email', 'cleolabs-product-compliance-for-woocommerce' ), required: true, type: 'email' }, flow.contactEmail ) ),
			el(
				'p',
				{ className: 'cleolabs-pc-consent' },
				el( 'input', { type: 'checkbox', id: 'cleolabs-pc-consent', name: 'consent', required: true } ),
				el(
					'label',
					{ htmlFor: 'cleolabs-pc-consent' },
					__( 'I agree to send this product information, my name, my email and my site name to Cleo Labs, which researches the rules with an AI model, emails me the report and may contact me about it.', 'cleolabs-product-compliance-for-woocommerce' ),
					' ',
					external( 'https://www.cleolabs.co/en/terms', __( 'Terms', 'cleolabs-product-compliance-for-woocommerce' ) ),
					' · ',
					external( 'https://www.cleolabs.co/en/privacy', __( 'Privacy policy', 'cleolabs-product-compliance-for-woocommerce' ) )
				)
			),
			message,
			footer( button( __( 'Back', 'cleolabs-product-compliance-for-woocommerce' ), () => informationStep( flow ) ), submit )
		);
		countries.addEventListener( 'change', () => {
			other.value = '';
		} );
		other.addEventListener( 'change', () => {
			countries.querySelectorAll( 'input' ).forEach( ( input ) => {
				input.checked = false;
			} );
		} );
		form.addEventListener( 'submit', async ( event ) => {
			event.preventDefault();
			const values = new FormData( form );
			const next = { ...flow, market: values.get( 'market' ) || values.get( 'other' ) || '', scenario: values.get( 'scenario' ), contactName: values.get( 'contactName' ), contactEmail: values.get( 'contactEmail' ) };
			if ( ! next.market ) {
				message.replaceChildren( problem( { message: __( 'Choose a country.', 'cleolabs-product-compliance-for-woocommerce' ) } ) );
				return;
			}
			const request = {
				product_id: next.draft.id,
				fields: Object.fromEntries( [ ...MAIN_FIELDS, ...MORE_FIELDS ].map( ( { key } ) => [ key, next.draft[ key ] || '' ] ) ),
				market: next.market,
				scenario: next.scenario,
				consent: values.get( 'consent' ) !== null,
			};
			const contact = { name: next.contactName, email: next.contactEmail };
			const current = screen;
			submit.disabled = true;
			message.replaceChildren( loading( __( 'Cleo is reading your product. This can take a minute.', 'cleolabs-product-compliance-for-woocommerce' ) ) );
			try {
				const questions = await api( '/questions', request );
				if ( current !== screen ) {
					return;
				}
				if ( questions.length ) {
					questionStep( { questions, index: 0, answers: {}, request: { ...request, ...contact }, back: () => countryStep( next ) } );
				} else {
					await launch( { ...request, ...contact }, {} );
				}
			} catch ( error ) {
				submit.disabled = false;
				message.replaceChildren( problem( error ) );
			}
		} );
		show( steps( 2 ), form );
		window.scrollTo( 0, 0 );
	}

	function questionStep( state ) {
		const { questions, index, answers } = state;
		const question = questions[ index ];
		const last = index === questions.length - 1;
		const options = ( question.options || [] ).filter( ( option ) => ! /^(unknown|i don.?t know.*)$/i.test( option ) );
		const given = answers[ question.id ] === 'unknown' ? '' : answers[ question.id ] || '';
		const text = el( 'textarea', { name: 'text', rows: 2, id: 'cleolabs-pc-answer', placeholder: __( 'A few words are enough…', 'cleolabs-product-compliance-for-woocommerce' ), value: options.includes( given ) ? '' : given } );
		const message = el( 'div', {} );
		const submit = submitButton( last ? __( 'Find the rules', 'cleolabs-product-compliance-for-woocommerce' ) : __( 'Continue', 'cleolabs-product-compliance-for-woocommerce' ) );
		const progress = el( 'progress', { max: questions.length, value: index + 1 } );
		progress.setAttribute( 'aria-label', __( 'Question progress', 'cleolabs-product-compliance-for-woocommerce' ) );
		const form = el(
			'form',
			{ className: 'cleolabs-pc-panel' },
			el(
				'p',
				{ className: 'cleolabs-pc-topline' },
				el( 'strong', {}, __( 'A few details', 'cleolabs-product-compliance-for-woocommerce' ) ),
				/* translators: 1: question number, 2: number of questions. */
				sprintf( __( 'Question %1$d of %2$d', 'cleolabs-product-compliance-for-woocommerce' ), index + 1, questions.length )
			),
			progress,
			heading( question.question, question.why ),
			options.length ? el( 'div', { className: 'cleolabs-pc-options' }, options.map( ( option ) => choice( 'option', option, option === given, el( 'span', {}, option ) ) ) ) : null,
			el( 'p', { className: 'cleolabs-pc-field' }, el( 'label', { htmlFor: 'cleolabs-pc-answer' }, options.length ? __( 'Or describe your situation', 'cleolabs-product-compliance-for-woocommerce' ) : __( 'Your answer', 'cleolabs-product-compliance-for-woocommerce' ) ), text ),
			el( 'p', { className: 'cleolabs-pc-muted' }, __( 'You do not know? Leave it empty and continue.', 'cleolabs-product-compliance-for-woocommerce' ) ),
			message,
			footer( button( __( 'Back', 'cleolabs-product-compliance-for-woocommerce' ), () => ( index ? questionStep( { ...state, index: index - 1 } ) : state.back() ) ), submit )
		);
		text.addEventListener( 'input', () => {
			form.querySelectorAll( '[name=option]' ).forEach( ( input ) => {
				input.checked = false;
			} );
		} );
		form.addEventListener( 'change', ( event ) => {
			if ( event.target.name === 'option' ) {
				text.value = '';
			}
		} );
		form.addEventListener( 'submit', async ( event ) => {
			event.preventDefault();
			const values = new FormData( form );
			const next = { ...answers, [ question.id ]: values.get( 'text' ).trim() || values.get( 'option' ) || 'unknown' };
			if ( ! last ) {
				questionStep( { ...state, answers: next, index: index + 1 } );
				return;
			}
			submit.disabled = true;
			message.replaceChildren( loading( __( 'Starting the research…', 'cleolabs-product-compliance-for-woocommerce' ) ) );
			try {
				await launch( state.request, next );
			} catch ( error ) {
				submit.disabled = false;
				message.replaceChildren( problem( error ) );
			}
		} );
		show( steps( 3 ), form );
		window.scrollTo( 0, 0 );
	}

	async function launch( request, answers ) {
		const check = await api( '/checks', { ...request, answers } );
		if ( check.status === 'draft' ) {
			await open( check.id );
		} else {
			showCheck( check );
		}
	}

	async function open( id ) {
		const current = show( panel( loading( __( 'Loading the check…', 'cleolabs-product-compliance-for-woocommerce' ) ) ) );
		try {
			const check = await api( '/checks/' + id );
			if ( current === screen ) {
				showCheck( check );
			}
		} catch ( error ) {
			if ( current === screen ) {
				show( panel( problem( error ), footer( button( __( 'All checks', 'cleolabs-product-compliance-for-woocommerce' ), home ) ) ) );
			}
		}
	}

	function showCheck( check ) {
		setAddress( { check: check.id } );
		window.scrollTo( 0, 0 );
		const back = button( '← ' + __( 'All checks', 'cleolabs-product-compliance-for-woocommerce' ), home );
		const place = check.markets.map( ( code ) => flag( code ) + ' ' + countryName( code ) ).join( ', ' );

		if ( check.status === 'researching' ) {
			const current = show(
				steps( 4 ),
				el(
					'section',
					{ className: 'cleolabs-pc-panel cleolabs-pc-waiting' },
					el( 'span', { className: 'cleolabs-pc-spinner is-large' } ),
					heading( __( 'Cleo is reading the official texts', 'cleolabs-product-compliance-for-woocommerce' ), check.product + ' · ' + place ),
					el( 'p', { role: 'status' }, __( 'This takes several minutes. You can leave this page: the report will be here when you come back, and a copy is sent to you by email.', 'cleolabs-product-compliance-for-woocommerce' ) ),
					back
				)
			);
			poll( check.id, current );
			return;
		}
		if ( check.toPay ) {
			show( payment( check, place, back ) );
			return;
		}
		if ( ! check.audit ) {
			const message = el( 'div', {} );
			const start = button(
				__( 'Start the research', 'cleolabs-product-compliance-for-woocommerce' ),
				async () => {
					start.disabled = true;
					try {
						showCheck( await api( '/checks/' + check.id + '/start', {} ) );
					} catch ( error ) {
						start.disabled = false;
						message.replaceChildren( problem( error ) );
					}
				},
				'primary'
			);
			show( panel( heading( check.product + ' · ' + place, check.status === 'failed' ? __( 'The research did not finish. You can start it again.', 'cleolabs-product-compliance-for-woocommerce' ) : __( 'The research has not started yet.', 'cleolabs-product-compliance-for-woocommerce' ) ), message, footer( back, start ) ) );
			return;
		}
		show( back, ...report( check ) );
	}

	function payment( check, place, back ) {
		const message = el( 'div', {} );
		const accepted = el( 'input', { type: 'checkbox', id: 'cleolabs-pc-refund', onchange: () => message.replaceChildren() } );
		const pay = button(
			/* translators: %s: price of one check. */
			sprintf( __( 'Pay %s and start the research', 'cleolabs-product-compliance-for-woocommerce' ), money( check.toPay ) ),
			async () => {
				if ( ! accepted.checked ) {
					message.replaceChildren( problem( { message: __( 'Accept the refund rule to continue.', 'cleolabs-product-compliance-for-woocommerce' ) } ) );
					accepted.focus();
					return;
				}
				pay.disabled = true;
				message.replaceChildren( loading( __( 'Opening the secure payment page…', 'cleolabs-product-compliance-for-woocommerce' ) ) );
				try {
					window.location.assign( ( await api( '/checks/' + check.id + '/pay', { refundRuleAccepted: true } ) ).url );
				} catch ( error ) {
					pay.disabled = false;
					message.replaceChildren( problem( error ) );
				}
			},
			'primary'
		);
		return panel(
			heading( __( 'Ready to start', 'cleolabs-product-compliance-for-woocommerce' ), check.product + ' · ' + place ),
			el( 'p', { className: 'cleolabs-pc-price' }, el( 'b', {}, money( check.toPay ) ), el( 'span', {}, __( 'VAT included · one product, one country', 'cleolabs-product-compliance-for-woocommerce' ) ) ),
			el(
				'ul',
				{ className: 'cleolabs-pc-promises' },
				[
					__( 'You pay by card on a secure Stripe page. Your card details never go through this site.', 'cleolabs-product-compliance-for-woocommerce' ),
					__( 'The research starts as soon as the payment is confirmed.', 'cleolabs-product-compliance-for-woocommerce' ),
				].map( ( text ) => el( 'li', {}, text ) )
			),
			el(
				'p',
				{ className: 'cleolabs-pc-consent cleolabs-pc-refund' },
				accepted,
				el( 'label', { htmlFor: 'cleolabs-pc-refund' }, __( 'I accept the refund rule: once the report is delivered, the payment is not refunded. If the research fails, I can start it again for free or ask for a refund.', 'cleolabs-product-compliance-for-woocommerce' ) )
			),
			message,
			footer( back, pay )
		);
	}

	function poll( id, current ) {
		setTimeout( async () => {
			if ( current !== screen ) {
				return;
			}
			try {
				const check = await api( '/checks/' + id );
				if ( current === screen && check.status !== 'researching' ) {
					showCheck( check );
					return;
				}
			} catch ( error ) {
				window.console.warn( error );
			}
			poll( id, current );
		}, POLL_MS );
	}

	function external( url, label ) {
		return /^https?:\/\//i.test( url || '' ) ? el( 'a', { href: url, target: '_blank', rel: 'noopener noreferrer' }, label ) : el( 'span', {}, label );
	}

	function categoryOf( action ) {
		const found = CATEGORIES.find( ( [ , , domains ] ) => domains.includes( action.domain ) );
		return found ? found[ 0 ] : 'documents';
	}

	function byText( actions ) {
		const texts = new Map();
		actions.forEach( ( action ) => {
			const source = ( action.sources || [] )[ 0 ];
			const title = source && source.title ? source.title.trim() : action.title;
			const key = title.toLowerCase();
			if ( ! texts.has( key ) ) {
				texts.set( key, { title, category: categoryOf( action ), actions: [] } );
			}
			texts.get( key ).actions.push( action );
		} );
		return [ ...texts.values() ];
	}

	function report( check ) {
		const markets = check.audit.marketAudits || [];
		return [
			...markets.flatMap( ( market ) => marketReport( check, market ) ),
			el(
				'section',
				{ className: 'cleolabs-pc-cta' },
				el( 'div', {}, el( 'h2', {}, __( 'Need a hand?', 'cleolabs-product-compliance-for-woocommerce' ) ), el( 'p', {}, __( 'A Cleo expert can check your certificates and test reports against these rules and tell you what is missing.', 'cleolabs-product-compliance-for-woocommerce' ) ) ),
				el( 'a', { className: 'cleolabs-pc-primary', href: MEETING_URL, target: '_blank', rel: 'noopener noreferrer' }, __( 'Talk to an expert', 'cleolabs-product-compliance-for-woocommerce' ) )
			),
			el( 'p', { className: 'cleolabs-pc-muted' }, __( 'This report helps you prepare. It is not legal advice and does not certify that the product complies.', 'cleolabs-product-compliance-for-woocommerce' ) ),
		];
	}

	function marketReport( check, market ) {
		const actions = market.actions || [];
		const texts = byText( actions );
		const documents = [ ...new Set( actions.flatMap( ( action ) => action.evidenceNeeded || [] ) ) ];
		const figure = ( value, label ) => el( 'div', {}, el( 'b', {}, String( value ) ), el( 'span', {}, label ) );
		return [
			panel(
				el( 'p', { className: 'cleolabs-pc-eyebrow' }, flag( market.market ) + ' ' + countryName( market.market ) ),
				el( 'h2', { className: 'cleolabs-pc-title' }, check.product ),
				el(
					'div',
					{ className: 'cleolabs-pc-figures' },
					figure( texts.length, _n( 'legal text to follow', 'legal texts to follow', texts.length, 'cleolabs-product-compliance-for-woocommerce' ) ),
					figure( actions.length, _n( 'obligation', 'obligations', actions.length, 'cleolabs-product-compliance-for-woocommerce' ) ),
					figure( documents.length, _n( 'document to gather', 'documents to gather', documents.length, 'cleolabs-product-compliance-for-woocommerce' ) )
				),
				check.status === 'partial' ? el( 'p', { className: 'cleolabs-pc-warning' }, __( 'The research did not cover everything. Have the missing points checked before you sell.', 'cleolabs-product-compliance-for-woocommerce' ) ) : null
			),
			texts.length
				? panel(
						heading( __( 'Rules to follow', 'cleolabs-product-compliance-for-woocommerce' ) ),
						CATEGORIES.map( ( [ key, label ] ) => {
							const group = texts.filter( ( text ) => text.category === key );
							return group.length ? el( 'div', { className: 'cleolabs-pc-category' }, el( 'h3', {}, label ), group.map( legalText ) ) : null;
						} )
				  )
				: null,
			documents.length ? documentsPanel( check.id + ':' + market.market, documents ) : null,
		].filter( Boolean );
	}

	function legalText( text ) {
		return el(
			'details',
			{ className: 'cleolabs-pc-text' },
			el(
				'summary',
				{},
				el( 'strong', {}, text.title ),
				/* translators: %d: number of obligations. */
				el( 'span', {}, sprintf( _n( '%d obligation', '%d obligations', text.actions.length, 'cleolabs-product-compliance-for-woocommerce' ), text.actions.length ) )
			),
			text.actions.map( obligation )
		);
	}

	function obligation( action ) {
		const facts = [
			[ __( 'Test', 'cleolabs-product-compliance-for-woocommerce' ), action.test ? [ action.test.standard, action.test.method ].filter( Boolean ).join( ', ' ) : '' ],
			[ __( 'Proof', 'cleolabs-product-compliance-for-woocommerce' ), ( action.evidenceNeeded || [] ).join( '; ' ) ],
			[ __( 'Who', 'cleolabs-product-compliance-for-woocommerce' ), action.owner ],
			...( action.sources || [] ).map( ( source ) => [ __( 'Source', 'cleolabs-product-compliance-for-woocommerce' ), external( source.url, [ source.title, source.article ].filter( Boolean ).join( ', ' ) ) ] ),
		].filter( ( [ , value ] ) => value );
		return el(
			'div',
			{ className: 'cleolabs-pc-obligation' },
			el( 'h4', {}, action.title ),
			action.why ? el( 'p', {}, action.why ) : null,
			el( 'dl', {}, facts.map( ( [ label, value ] ) => [ el( 'dt', {}, label ), el( 'dd', {}, value ) ] ) )
		);
	}

	function documentsPanel( id, documents ) {
		const key = 'cleolabs-pc:' + id;
		let ticked = [];
		try {
			ticked = JSON.parse( window.localStorage.getItem( key ) ) || [];
		} catch ( error ) {
			ticked = [];
		}
		const count = el( 'p', { className: 'cleolabs-pc-muted', role: 'status' } );
		const refresh = () => {
			/* translators: 1: number of documents gathered, 2: total number of documents. */
			count.textContent = sprintf( __( '%1$d of %2$d gathered. Saved in this browser only.', 'cleolabs-product-compliance-for-woocommerce' ), documents.filter( ( item ) => ticked.includes( item ) ).length, documents.length );
		};
		refresh();
		return panel(
			heading( __( 'Documents to gather', 'cleolabs-product-compliance-for-woocommerce' ) ),
			el(
				'div',
				{ className: 'cleolabs-pc-documents' },
				documents.map( ( item ) =>
					el(
						'label',
						{},
						el( 'input', {
							type: 'checkbox',
							checked: ticked.includes( item ),
							onchange: ( event ) => {
								ticked = event.target.checked ? [ ...ticked, item ] : ticked.filter( ( other ) => other !== item );
								refresh();
								try {
									window.localStorage.setItem( key, JSON.stringify( ticked ) );
								} catch ( error ) {
									window.console.warn( error );
								}
							},
						} ),
						el( 'span', {}, item )
					)
				)
			),
			count
		);
	}

	const params = new URLSearchParams( window.location.search );
	if ( /^[0-9a-f-]{36}$/i.test( params.get( 'check' ) || '' ) ) {
		open( params.get( 'check' ) );
	} else if ( /^\d+$/.test( params.get( 'product' ) || '' ) ) {
		review( params.get( 'product' ) );
	} else {
		home();
	}
} )( window.wp, window.cleolabsPC );
