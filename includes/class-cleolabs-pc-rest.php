<?php
/**
 * REST routes used by the plugin's admin page.
 *
 * @package Cleolabs_Product_Compliance
 */

defined( 'ABSPATH' ) || exit;

/**
 * Admin-only REST routes.
 */
class Cleolabs_PC_Rest {

	const ROUTE_NAMESPACE = 'cleolabs-pc/v1';
	const CHECK_ID        = '(?P<id>[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})';
	const SCENARIOS       = array( 'new-product', 'new-market', 'manufacturer' );

	/**
	 * Cleo client.
	 *
	 * @var Cleolabs_PC_Client
	 */
	private $client;

	/**
	 * Constructor.
	 *
	 * @param Cleolabs_PC_Client $client Cleo client.
	 */
	public function __construct( Cleolabs_PC_Client $client ) {
		$this->client = $client;
	}

	/**
	 * Hooks.
	 */
	public function register() {
		add_action( 'rest_api_init', array( $this, 'routes' ) );
	}

	/**
	 * Declares the routes.
	 */
	public function routes() {
		$this->route( '/products', 'GET', 'search_products', array( 'search' => array( 'type' => 'string', 'default' => '', 'sanitize_callback' => 'sanitize_text_field' ) ) );
		$this->route( '/products/(?P<id>\d+)', 'GET', 'get_product' );

		$request_args = array(
			'product_id' => array( 'type' => 'integer', 'required' => true ),
			'fields'     => array( 'type' => 'object', 'required' => true ),
			'scenario'   => array( 'type' => 'string', 'required' => true, 'enum' => self::SCENARIOS ),
			'market'     => array( 'type' => 'string', 'required' => true, 'pattern' => '^[A-Z]{2}$' ),
			'consent'    => array( 'type' => 'boolean', 'required' => true ),
		);
		$this->route( '/questions', 'POST', 'questions', $request_args );
		$this->route(
			'/checks',
			'POST',
			'create_check',
			$request_args + array(
				'answers' => array( 'type' => 'object', 'default' => array() ),
				'name'    => array( 'type' => 'string', 'required' => true, 'sanitize_callback' => 'sanitize_text_field' ),
				'email'   => array( 'type' => 'string', 'required' => true, 'sanitize_callback' => 'sanitize_email' ),
			)
		);
		$this->route( '/checks', 'GET', 'list_checks' );
		$this->route( '/checks/' . self::CHECK_ID, 'GET', 'get_check' );
		$this->route( '/checks/' . self::CHECK_ID . '/start', 'POST', 'start_check' );
		$this->route( '/checks/' . self::CHECK_ID . '/pay', 'POST', 'pay_check', array( 'refundRuleAccepted' => array( 'type' => 'boolean', 'required' => true ) ) );
		$this->route( '/offer', 'GET', 'get_offer' );
	}

	/**
	 * Registers one route.
	 *
	 * @param string $path     Path.
	 * @param string $method   HTTP method.
	 * @param string $callback Method of this class.
	 * @param array  $args     Arguments.
	 */
	private function route( $path, $method, $callback, array $args = array() ) {
		register_rest_route(
			self::ROUTE_NAMESPACE,
			$path,
			array(
				'methods'             => $method,
				'callback'            => array( $this, $callback ),
				'permission_callback' => array( $this, 'can_use' ),
				'args'                => array_map( array( $this, 'validated' ), $args ),
			)
		);
	}

	/**
	 * Keeps schema validation when an argument has its own sanitizer.
	 *
	 * @param array $arg Argument.
	 * @return array
	 */
	private function validated( array $arg ) {
		return $arg + array( 'validate_callback' => 'rest_validate_request_arg' );
	}

	/**
	 * Only shop managers and administrators.
	 *
	 * @return bool
	 */
	public function can_use() {
		return current_user_can( CLEOLABS_PC_CAPABILITY );
	}

	/**
	 * Finds products by name or SKU.
	 *
	 * @param WP_REST_Request $request Request.
	 * @return WP_REST_Response
	 */
	public function search_products( WP_REST_Request $request ) {
		$query = array(
			'limit'   => 12,
			'status'  => array( 'publish', 'private', 'draft', 'pending' ),
			'orderby' => 'date',
			'order'   => 'DESC',
		);
		$term = $request->get_param( 'search' );
		if ( '' !== $term ) {
			$ids = array_filter( array_map( 'absint', WC_Data_Store::load( 'product' )->search_products( $term, '', false, true, 12 ) ) );
			if ( ! $ids ) {
				return rest_ensure_response( array() );
			}
			$query['include'] = $ids;
		}
		return rest_ensure_response(
			array_map(
				static function ( WC_Product $product ) {
					return array(
						'id'    => $product->get_id(),
						'name'  => html_entity_decode( $product->get_name(), ENT_QUOTES, 'UTF-8' ),
						'sku'   => $product->get_sku(),
						'image' => (string) wp_get_attachment_image_url( (int) $product->get_image_id(), 'thumbnail' ),
					);
				},
				wc_get_products( $query )
			)
		);
	}

	/**
	 * Product sheet to review.
	 *
	 * @param WP_REST_Request $request Request.
	 * @return WP_REST_Response|WP_Error
	 */
	public function get_product( WP_REST_Request $request ) {
		$product = $this->product( $request->get_param( 'id' ) );
		return is_wp_error( $product ) ? $product : rest_ensure_response( Cleolabs_PC_Product::draft( $product ) );
	}

	/**
	 * Asks Cleo what is missing to research the rules.
	 *
	 * @param WP_REST_Request $request Request.
	 * @return WP_REST_Response|WP_Error
	 */
	public function questions( WP_REST_Request $request ) {
		$input = $this->input( $request );
		if ( is_wp_error( $input ) ) {
			return $input;
		}
		$result = $this->client->post( '/questions', $input + array( 'answers' => new stdClass() ), 120 );
		if ( is_wp_error( $result ) ) {
			return $result;
		}
		return rest_ensure_response( isset( $result['questions'] ) && is_array( $result['questions'] ) ? $result['questions'] : array() );
	}

	/**
	 * Creates a check and starts its research.
	 *
	 * @param WP_REST_Request $request Request.
	 * @return WP_REST_Response|WP_Error
	 */
	public function create_check( WP_REST_Request $request ) {
		$input = $this->input( $request );
		if ( is_wp_error( $input ) ) {
			return $input;
		}
		$answers = $this->answers( $request->get_param( 'answers' ) );
		$name    = $request->get_param( 'name' );
		$created = $this->client->post(
			'/workspaces',
			$input + array(
				'answers' => (object) $answers,
				'contact' => array(
					'name'    => '' !== $name ? $name : __( 'WooCommerce merchant', 'cleolabs-product-compliance-for-woocommerce' ),
					'email'   => $request->get_param( 'email' ),
					'company' => mb_substr( html_entity_decode( get_bloginfo( 'name' ), ENT_QUOTES, 'UTF-8' ), 0, 250 ),
				),
			)
		);
		if ( is_wp_error( $created ) ) {
			return $created;
		}
		return rest_ensure_response( $this->present( $this->started_or_draft( $created['workspace'], $answers ) ) );
	}

	/**
	 * Starts the research, or returns the draft unchanged if it could not start.
	 *
	 * @param array $draft   Workspace just created.
	 * @param array $answers Answers.
	 * @return array
	 */
	private function started_or_draft( array $draft, array $answers ) {
		$started = $this->client->post( '/workspaces/' . $draft['id'] . '/research', array( 'answers' => (object) $answers ) );
		return is_wp_error( $started ) ? $draft : $started['workspace'];
	}

	/**
	 * Price of the next check. Nothing is sent before the site has used the service.
	 *
	 * @return WP_REST_Response|WP_Error
	 */
	public function get_offer() {
		if ( ! $this->client->has_used_service() ) {
			return rest_ensure_response( array( 'freeAvailable' => true, 'price' => array( 'amountCents' => 2000, 'currency' => 'eur' ) ) );
		}
		$offer = $this->client->get( '/site/offer' );
		return is_wp_error( $offer ) ? $offer : rest_ensure_response( $offer );
	}

	/**
	 * Returns the address of the Stripe page where a check is paid.
	 *
	 * @param WP_REST_Request $request Request.
	 * @return WP_REST_Response|WP_Error
	 */
	public function pay_check( WP_REST_Request $request ) {
		$result = $this->client->post( '/workspaces/' . $request->get_param( 'id' ) . '/site-checkout', array( 'returnUrl' => admin_url( 'admin.php' ), 'refundRuleAccepted' => $request->get_param( 'refundRuleAccepted' ) ) );
		return is_wp_error( $result ) ? $result : rest_ensure_response( array( 'url' => esc_url_raw( $result['url'], array( 'https', 'http' ) ) ) );
	}

	/**
	 * Starts or restarts the research of a check.
	 *
	 * @param WP_REST_Request $request Request.
	 * @return WP_REST_Response|WP_Error
	 */
	public function start_check( WP_REST_Request $request ) {
		$result = $this->client->post( '/workspaces/' . $request->get_param( 'id' ) . '/research', array( 'answers' => new stdClass() ) );
		return is_wp_error( $result ) ? $result : rest_ensure_response( $this->present( $result['workspace'] ) );
	}

	/**
	 * Checks made from this site.
	 *
	 * @return WP_REST_Response|WP_Error
	 */
	public function list_checks() {
		if ( ! $this->client->has_used_service() ) {
			return rest_ensure_response( array() );
		}
		$result = $this->client->get( '/workspaces' );
		if ( is_wp_error( $result ) ) {
			return $result;
		}
		return rest_ensure_response(
			array_map(
				function ( $workspace ) {
					$check = $this->present( $workspace );
					unset( $check['audit'] );
					return $check;
				},
				isset( $result['workspaces'] ) && is_array( $result['workspaces'] ) ? $result['workspaces'] : array()
			)
		);
	}

	/**
	 * One check, with its report once ready.
	 *
	 * @param WP_REST_Request $request Request.
	 * @return WP_REST_Response|WP_Error
	 */
	public function get_check( WP_REST_Request $request ) {
		$path   = '/workspaces/' . $request->get_param( 'id' );
		$result = $this->client->get( $path );
		if ( is_wp_error( $result ) ) {
			return $result;
		}
		if ( 'draft' !== $result['workspace']['status'] ) {
			return rest_ensure_response( $this->present( $result['workspace'] ) );
		}

		$offer = $this->client->get( '/site/offer?check=' . $request->get_param( 'id' ) );
		if ( is_wp_error( $offer ) ) {
			return $offer;
		}
		if ( 'paid' === $offer['check']['status'] ) {
			$result = $this->client->get( $path );
			return is_wp_error( $result ) ? $result : rest_ensure_response( $this->present( $result['workspace'] ) );
		}
		$to_pay = 'unpaid' === $offer['check']['status'] && ! $offer['freeAvailable'];
		return rest_ensure_response( $this->present( $result['workspace'] ) + array( 'toPay' => $to_pay ? $offer['price'] : null ) );
	}

	/**
	 * Part of a check the page needs.
	 *
	 * @param array $workspace Workspace returned by Cleo.
	 * @return array
	 */
	private function present( array $workspace ) {
		return array(
			'id'        => $workspace['id'],
			'status'    => isset( $workspace['status'] ) ? $workspace['status'] : 'draft',
			'createdAt' => isset( $workspace['createdAt'] ) ? $workspace['createdAt'] : '',
			'product'   => isset( $workspace['products'][0]['name'] ) ? $workspace['products'][0]['name'] : '',
			'markets'   => isset( $workspace['markets'] ) ? $workspace['markets'] : array(),
			'audit'     => isset( $workspace['audit'] ) ? $workspace['audit'] : null,
		);
	}

	/**
	 * Common part of the requests that send a product to Cleo.
	 *
	 * @param WP_REST_Request $request Request.
	 * @return array|WP_Error
	 */
	private function input( WP_REST_Request $request ) {
		if ( true !== $request->get_param( 'consent' ) ) {
			return new WP_Error( 'cleolabs_pc_consent', __( 'Agree to send the product information to Cleo to continue.', 'cleolabs-product-compliance-for-woocommerce' ), array( 'status' => 400 ) );
		}
		$product = $this->product( $request->get_param( 'product_id' ) );
		if ( is_wp_error( $product ) ) {
			return $product;
		}
		$reference = Cleolabs_PC_Product::reference( $product, (array) $request->get_param( 'fields' ) );
		if ( is_wp_error( $reference ) ) {
			return $reference;
		}
		return array(
			'scenario'   => $request->get_param( 'scenario' ),
			'markets'    => array( $request->get_param( 'market' ) ),
			'references' => array( $reference ),
		);
	}

	/**
	 * Cleans the answers to Cleo's questions.
	 *
	 * @param mixed $answers Raw answers.
	 * @return array
	 */
	private function answers( $answers ) {
		$clean = array();
		foreach ( array_slice( (array) $answers, 0, 40, true ) as $key => $answer ) {
			$key = sanitize_text_field( (string) $key );
			if ( '' !== $key && strlen( $key ) <= 200 && 0 !== strpos( $key, '__' ) && is_string( $answer ) ) {
				$clean[ $key ] = mb_substr( sanitize_textarea_field( $answer ), 0, 2000 );
			}
		}
		return $clean;
	}

	/**
	 * Loads a product.
	 *
	 * @param int $id Product ID.
	 * @return WC_Product|WP_Error
	 */
	private function product( $id ) {
		$product = wc_get_product( absint( $id ) );
		return $product ? $product : new WP_Error( 'cleolabs_pc_product', __( 'This product could not be found.', 'cleolabs-product-compliance-for-woocommerce' ), array( 'status' => 404 ) );
	}
}
