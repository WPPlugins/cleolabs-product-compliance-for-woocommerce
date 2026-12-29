<?php
/**
 * HTTP client for the Cleo Launch API.
 *
 * @package Cleolabs_Product_Compliance
 */

defined( 'ABSPATH' ) || exit;

/**
 * Calls Cleo with a random token that belongs to this site only.
 */
class Cleolabs_PC_Client {

	const TOKEN_OPTION = 'cleolabs_pc_site_token';
	const API_PATH     = '/api/launch/diagnostic';

	/**
	 * Whether this site has already used the service.
	 *
	 * @return bool
	 */
	public function has_used_service() {
		return '' !== (string) get_option( self::TOKEN_OPTION, '' );
	}

	/**
	 * Sends a GET request.
	 *
	 * @param string $path API path.
	 * @return array|WP_Error
	 */
	public function get( $path ) {
		return $this->request( 'GET', $path, null, 60 );
	}

	/**
	 * Sends a POST request.
	 *
	 * @param string $path    API path.
	 * @param array  $body    Request body.
	 * @param int    $timeout Seconds.
	 * @return array|WP_Error
	 */
	public function post( $path, array $body, $timeout = 60 ) {
		return $this->request( 'POST', $path, $body, $timeout );
	}

	/**
	 * Returns the site token, created on first use.
	 *
	 * @return string
	 */
	private function token() {
		$token = (string) get_option( self::TOKEN_OPTION, '' );
		if ( '' === $token ) {
			add_option( self::TOKEN_OPTION, 'cleo_site_' . bin2hex( random_bytes( 32 ) ), '', false );
			$token = (string) get_option( self::TOKEN_OPTION, '' );
		}
		return $token;
	}

	/**
	 * Base URL of the service.
	 *
	 * @return string
	 */
	private function base_url() {
		return defined( 'CLEOLABS_PC_API_BASE' ) ? untrailingslashit( CLEOLABS_PC_API_BASE ) : 'https://www.cleolabs.co';
	}

	/**
	 * Sends one request and decodes the answer.
	 *
	 * @param string     $method  HTTP method.
	 * @param string     $path    API path.
	 * @param array|null $body    Request body.
	 * @param int        $timeout Seconds.
	 * @return array|WP_Error
	 */
	private function request( $method, $path, $body, $timeout ) {
		$args = array(
			'method'     => $method,
			'timeout'    => $timeout,
			'user-agent' => 'Cleolabs-Product-Compliance/' . CLEOLABS_PC_VERSION,
			'headers'    => array(
				'Accept'        => 'application/json',
				'Authorization' => 'Bearer ' . $this->token(),
				'X-Cleo-Site'   => (string) wp_parse_url( admin_url(), PHP_URL_HOST ),
			),
		);
		if ( null !== $body ) {
			$args['headers']['Content-Type'] = 'application/json';
			$args['body']                    = wp_json_encode( $body );
		}

		$response = wp_remote_request( $this->base_url() . self::API_PATH . $path, $args );
		if ( is_wp_error( $response ) ) {
			return $this->error( 'unreachable', 502 );
		}

		$status = (int) wp_remote_retrieve_response_code( $response );
		$data   = json_decode( wp_remote_retrieve_body( $response ), true );
		if ( $status < 200 || $status > 299 ) {
			$category = is_array( $data ) && isset( $data['error'] ) && is_string( $data['error'] ) ? sanitize_key( $data['error'] ) : 'unavailable';
			return $this->error( $category, $status >= 400 && $status < 500 ? $status : 502 );
		}
		return is_array( $data ) ? $data : $this->error( 'unavailable', 502 );
	}

	/**
	 * Builds an error the merchant can understand.
	 *
	 * @param string $category Error category returned by the service.
	 * @param int    $status   HTTP status for the REST answer.
	 * @return WP_Error
	 */
	private function error( $category, $status ) {
		switch ( $category ) {
			case 'rate_limited':
			case 'launch_capacity_reached':
				$message = __( 'Cleo is busy. Try again in a minute.', 'cleolabs-product-compliance-for-woocommerce' );
				break;
			case 'invalid_email':
				$message = __( 'Enter a valid email address.', 'cleolabs-product-compliance-for-woocommerce' );
				break;
			case 'invalid_markets':
				$message = __( 'Choose a valid country.', 'cleolabs-product-compliance-for-woocommerce' );
				break;
			case 'payment_required':
				$message = __( 'This check has to be paid before the research starts.', 'cleolabs-product-compliance-for-woocommerce' );
				break;
			case 'site_daily_limit':
				$message = __( 'You have reached the number of new checks for today. Try again tomorrow.', 'cleolabs-product-compliance-for-woocommerce' );
				break;
			case 'refund_rule_not_accepted':
				$message = __( 'Accept the refund rule to continue.', 'cleolabs-product-compliance-for-woocommerce' );
				break;
			case 'already_paid':
				$message = __( 'This check is already paid. Reload the page.', 'cleolabs-product-compliance-for-woocommerce' );
				break;
			case 'payment_unavailable':
				$message = __( 'The payment page is not available. Nothing was charged. Try again in a moment.', 'cleolabs-product-compliance-for-woocommerce' );
				break;
			case 'attempts_exhausted':
				$message = __( 'The research failed several times. Write to contact@cleolabs.co and we will sort it out with you.', 'cleolabs-product-compliance-for-woocommerce' );
				break;
			case 'refunded':
				$message = __( 'This check was refunded, so its research can no longer be started.', 'cleolabs-product-compliance-for-woocommerce' );
				break;
			case 'workspace_not_found':
				$message = __( 'This check could not be found.', 'cleolabs-product-compliance-for-woocommerce' );
				break;
			case 'unreachable':
				$message = __( 'Cleo could not be reached from this site. Try again in a moment.', 'cleolabs-product-compliance-for-woocommerce' );
				break;
			default:
				/* translators: %s: technical error category. */
				$message = sprintf( __( 'Cleo could not complete this step (%s).', 'cleolabs-product-compliance-for-woocommerce' ), $category );
		}
		return new WP_Error( 'cleolabs_pc_' . $category, $message, array( 'status' => $status ) );
	}
}
