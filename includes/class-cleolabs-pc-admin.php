<?php
/**
 * Admin page and links.
 *
 * @package Cleolabs_Product_Compliance
 */

defined( 'ABSPATH' ) || exit;

/**
 * Admin integration.
 */
class Cleolabs_PC_Admin {

	const PAGE = 'cleolabs-product-compliance';

	/**
	 * Hook suffix of the page.
	 *
	 * @var string
	 */
	private $hook = '';

	/**
	 * Hooks.
	 */
	public function register() {
		add_action( 'admin_menu', array( $this, 'menu' ), 60 );
		add_action( 'admin_enqueue_scripts', array( $this, 'assets' ) );
		add_action( 'admin_init', array( $this, 'privacy_text' ) );
		add_filter( 'post_row_actions', array( $this, 'row_action' ), 20, 2 );
		add_filter( 'plugin_action_links_' . plugin_basename( CLEOLABS_PC_FILE ), array( $this, 'plugin_link' ) );
	}

	/**
	 * Adds the page under WooCommerce.
	 */
	public function menu() {
		$this->hook = (string) add_submenu_page(
			'woocommerce',
			__( 'Product compliance', 'cleolabs-product-compliance-for-woocommerce' ),
			__( 'Product compliance', 'cleolabs-product-compliance-for-woocommerce' ),
			CLEOLABS_PC_CAPABILITY,
			self::PAGE,
			array( $this, 'render' )
		);
	}

	/**
	 * Prints the container of the page.
	 */
	public function render() {
		?>
		<div class="wrap cleolabs-pc">
			<h1><?php esc_html_e( 'Product compliance', 'cleolabs-product-compliance-for-woocommerce' ); ?></h1>
			<div class="cleolabs-pc-intro">
				<p class="cleolabs-pc-eyebrow">Cleo Launch</p>
				<p class="cleolabs-pc-lead"><?php esc_html_e( 'Know the rules before you sell in a new country.', 'cleolabs-product-compliance-for-woocommerce' ); ?></p>
			</div>
			<div id="cleolabs-pc-app"><noscript><?php esc_html_e( 'This page needs JavaScript.', 'cleolabs-product-compliance-for-woocommerce' ); ?></noscript></div>
		</div>
		<?php
	}

	/**
	 * Loads the assets on the plugin's page only.
	 *
	 * @param string $hook Current page.
	 */
	public function assets( $hook ) {
		if ( '' === $this->hook || $hook !== $this->hook ) {
			return;
		}
		$user = wp_get_current_user();
		wp_enqueue_style( 'cleolabs-pc-admin', plugins_url( 'assets/admin.css', CLEOLABS_PC_FILE ), array(), CLEOLABS_PC_VERSION );
		wp_enqueue_script( 'cleolabs-pc-admin', plugins_url( 'assets/admin.js', CLEOLABS_PC_FILE ), array( 'wp-api-fetch', 'wp-i18n' ), CLEOLABS_PC_VERSION, true );
		wp_set_script_translations( 'cleolabs-pc-admin', 'cleolabs-product-compliance-for-woocommerce' );
		wp_add_inline_script(
			'cleolabs-pc-admin',
			'window.cleolabsPC = ' . wp_json_encode(
				array(
					'pageUrl'   => self::url(),
					'countries' => array_map(
						static function ( $name ) {
							return html_entity_decode( $name, ENT_QUOTES, 'UTF-8' );
						},
						WC()->countries->get_countries()
					),
					'name'      => $user->display_name,
					'email'     => $user->user_email,
				),
				JSON_HEX_TAG | JSON_HEX_AMP
			) . ';',
			'before'
		);
	}

	/**
	 * Adds "Check compliance" to the product list.
	 *
	 * @param array   $actions Row actions.
	 * @param WP_Post $post    Post.
	 * @return array
	 */
	public function row_action( $actions, $post ) {
		if ( 'product' === $post->post_type && 'trash' !== $post->post_status && current_user_can( CLEOLABS_PC_CAPABILITY ) ) {
			$actions['cleolabs_pc'] = sprintf( '<a href="%s">%s</a>', esc_url( add_query_arg( 'product', $post->ID, self::url() ) ), esc_html__( 'Check compliance', 'cleolabs-product-compliance-for-woocommerce' ) );
		}
		return $actions;
	}

	/**
	 * Adds a link on the Plugins screen.
	 *
	 * @param array $links Links.
	 * @return array
	 */
	public function plugin_link( $links ) {
		array_unshift( $links, sprintf( '<a href="%s">%s</a>', esc_url( self::url() ), esc_html__( 'Check a product', 'cleolabs-product-compliance-for-woocommerce' ) ) );
		return $links;
	}

	/**
	 * Suggests a text for the site's privacy policy.
	 */
	public function privacy_text() {
		wp_add_privacy_policy_content(
			'Cleolabs Product Compliance for WooCommerce',
			wp_kses_post( wpautop( __( 'When a shop manager requests a product compliance check, the product information, the site name and the name and email address entered in the form are sent to Cleo Labs (cleolabs.co). No customer or order data is sent.', 'cleolabs-product-compliance-for-woocommerce' ) ) )
		);
	}

	/**
	 * URL of the page.
	 *
	 * @return string
	 */
	private static function url() {
		return admin_url( 'admin.php?page=' . self::PAGE );
	}
}
