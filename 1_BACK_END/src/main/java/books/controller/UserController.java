// TAM TAT DANG NHAP: bo comment ca file de bat lai.
// package books.controller;
//
// import books.config.JwtTokenProvider;
// import books.entity.CustomUserDetails;
// import books.request.LoginRequest;
// import books.response.LoginResponse;
// import org.springframework.beans.factory.annotation.Autowired;
// import org.springframework.http.HttpStatus;
// import org.springframework.http.ResponseEntity;
// import org.springframework.security.authentication.AuthenticationManager;
// import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
// import org.springframework.security.core.Authentication;
// import org.springframework.security.core.context.SecurityContextHolder;
// import org.springframework.web.bind.annotation.PostMapping;
// import org.springframework.web.bind.annotation.RequestBody;
// import org.springframework.web.bind.annotation.RestController;
//
// @RestController
// public class UserController {
//     @Autowired
//     AuthenticationManager authenticationManager;
//
//     @Autowired
//     private JwtTokenProvider tokenProvider;
//
//     @PostMapping("/login")
//     public ResponseEntity<?> authenticateUser(@RequestBody LoginRequest loginRequest) {
//         // Xác thực từ username và password.
//         try {
//             Authentication authentication = authenticationManager.authenticate(
//                     new UsernamePasswordAuthenticationToken(
//                             loginRequest.getUsername(),
//                             loginRequest.getPassword()
//                     )
//             );
//             // Nếu không xảy ra exception tức là thông tin hợp lệ
//             // Set thông tin authentication vào Security Context
//             SecurityContextHolder.getContext().setAuthentication(authentication);
//             // Trả về jwt cho người dùng.
//             String jwt = tokenProvider.generateToken((CustomUserDetails) authentication.getPrincipal());
//             LoginResponse response = new LoginResponse(jwt);
//             return new ResponseEntity<>(response, HttpStatus.OK);
//         } catch (Exception e) {
//             throw e;
//         }
//     }
// }
